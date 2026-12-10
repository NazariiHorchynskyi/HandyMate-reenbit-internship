using Microsoft.EntityFrameworkCore;

using ServiceProvider.Application.Estimates.ListEstimates;
using ServiceProvider.Domain.Estimates;
using ServiceProvider.Infrastructure.Persistence;

namespace ServiceProvider.Infrastructure.Tests.Persistence;

/// <summary>The Estimates list on SQL Server (Story 4.13, Design Note 4.13-T1): every status, the order, the row content, the live Job title and the isolation between Providers.</summary>
public sealed partial class EstimateRepositoryTests
{
    [Fact]
    public async Task The_list_of_a_Provider_with_no_Estimates_is_empty()
    {
        var seed = await SeedAsync();

        Assert.Empty(await ListEstimatesAsync(seed.Provider.Id));
    }

    [Fact]
    public async Task The_list_has_every_status_with_the_row_content_and_a_null_address_when_there_is_none()
    {
        var seed = await SeedAsync();
        var (_, estimate) = await CreateAsync(seed.Provider.Id, seed.JobId, Valve, Labor);
        var secondJobId = await SaveJobAsync(seed.Provider.Id, seed.CustomerId);
        var (_, second) = await CreateAsync(seed.Provider.Id, secondJobId, Valve);
        await using (var plain = await CreateContextAsync(currentProviderId: null))
        {
            await plain.Database.ExecuteSqlAsync($"UPDATE Estimates SET Address = NULL, Status = {nameof(EstimateStatus.Approved)} WHERE Id = {second.Id}");
        }

        var rows = await ListEstimatesAsync(seed.Provider.Id);

        Assert.Equal(2, rows.Count);
        var draft = rows.Single(row => row.Id == estimate.Id);
        Assert.Equal(
            ("E-0001", EstimateStatus.Draft, 178.49m, seed.JobId, "Fix kitchen sink", "Test Customer", "12 Main St"),
            (draft.Number, draft.Status, draft.Total, draft.JobId, draft.JobTitle, draft.CustomerName, draft.Address));
        var approved = rows.Single(row => row.Id == second.Id);
        Assert.Equal((EstimateStatus.Approved, null), (approved.Status, approved.Address));
    }

    [Fact]
    public async Task The_list_is_by_the_day_made_newest_first_and_the_same_day_by_number_highest_first()
    {
        var seed = await SeedAsync();
        var (_, first) = await CreateAsync(seed.Provider.Id, seed.JobId, Valve);
        var secondJobId = await SaveJobAsync(seed.Provider.Id, seed.CustomerId);
        var (_, second) = await CreateAsync(seed.Provider.Id, secondJobId, Valve);
        var thirdJobId = await SaveJobAsync(seed.Provider.Id, seed.CustomerId);
        var (_, third) = await CreateAsync(seed.Provider.Id, thirdJobId, Valve);
        await using (var plain = await CreateContextAsync(currentProviderId: null))
        {
            await plain.Database.ExecuteSqlAsync($"UPDATE Estimates SET CreatedOn = '2020-01-01' WHERE Id = {second.Id}");
            await plain.Database.ExecuteSqlAsync($"UPDATE Estimates SET CreatedOn = '2020-01-02' WHERE Id IN ({first.Id}, {third.Id})");
        }

        var rows = await ListEstimatesAsync(seed.Provider.Id);

        Assert.Equal(["E-0003", "E-0001", "E-0002"], rows.Select(row => row.Number));
    }

    [Fact]
    public async Task The_list_shows_the_Jobs_current_title_and_the_copied_Customer_name()
    {
        var seed = await SeedAsync();
        var (_, estimate) = await CreateAsync(seed.Provider.Id, seed.JobId, Valve);
        await using (var plain = await CreateContextAsync(currentProviderId: null))
        {
            await plain.Database.ExecuteSqlAsync($"UPDATE Jobs SET Description = 'Renamed job' WHERE Id = {seed.JobId}");
            await plain.Database.ExecuteSqlAsync($"UPDATE Customers SET Name = 'Renamed Customer' WHERE Id = {seed.CustomerId}");
        }

        var row = Assert.Single(await ListEstimatesAsync(seed.Provider.Id));

        Assert.Equal((estimate.Id, "Renamed job", "Test Customer"), (row.Id, row.JobTitle, row.CustomerName));
    }

    [Fact]
    public async Task The_list_never_has_another_Providers_Estimates_or_any_without_a_current_Provider()
    {
        var seed = await SeedAsync();
        var other = await SeedAsync();
        var (_, mine) = await CreateAsync(seed.Provider.Id, seed.JobId, Valve);
        var (_, theirs) = await CreateAsync(other.Provider.Id, other.JobId, Valve);

        Assert.Equal([mine.Id], (await ListEstimatesAsync(seed.Provider.Id)).Select(row => row.Id));
        Assert.Equal([theirs.Id], (await ListEstimatesAsync(other.Provider.Id)).Select(row => row.Id));
        Assert.Empty(await ListEstimatesAsync(currentProviderId: null));
    }

    private static async Task<IReadOnlyList<EstimateListItem>> ListEstimatesAsync(Guid? currentProviderId)
    {
        await using var dbContext = await CreateContextAsync(currentProviderId);
        return await new EstimateListReader(dbContext).ListAsync(CancellationToken.None);
    }
}