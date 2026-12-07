using Microsoft.EntityFrameworkCore;

using ServiceProvider.Application.Estimates;
using ServiceProvider.Application.Estimates.PublicEstimates;
using ServiceProvider.Domain.CatalogItems;
using ServiceProvider.Domain.Estimates;
using ServiceProvider.Infrastructure.Persistence;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Infrastructure.Tests.Persistence;

/// <summary>The token lookup of the Customer's link on SQL Server (Story 4.7, Design Note 4.7-T1): no current Provider, exact match, live Job title and company block.</summary>
public sealed partial class EstimateRepositoryTests
{
    [Fact]
    public async Task The_public_read_finds_the_Estimate_by_its_token_with_no_current_Provider_and_the_live_title_and_company()
    {
        var seed = await SeedAsync();
        var (_, estimate) = await CreateAsync(seed.Provider.Id, seed.JobId, Valve, Labor);
        var (_, token, _) = await GenerateAsync(seed.Provider.Id, estimate.Id, DateTimeOffset.UtcNow);

        var record = (await PublicReadAsync(token))!;

        Assert.Equal((EstimateStatus.Draft, "E-0001", "Fix kitchen sink", 0), (record.Status, record.View.Number, record.View.JobTitle, record.View.Version));
        Assert.Equal(("Test Customer", "5552345678", "12 Main St"), (record.View.CustomerName, record.View.CustomerPhone, record.View.Address));
        Assert.Equal(["Valve", "Labor"], record.View.Items.Select(item => item.Name));
        Assert.Equal([true, false], record.View.Items.Select(item => item.Taxable));
        Assert.Equal((170.5m, 7.99m, 178.49m, "Sales tax", 8.875m), (record.View.Subtotal, record.View.Tax, record.View.Total, record.View.TaxName, record.View.TaxRate));
        Assert.Equal(("Acme Plumbing", "1 Shop Rd"), (record.View.Company.BusinessName, record.View.Company.Address));
        Assert.Equal(["5552223333"], record.View.Company.Phones);
        Assert.StartsWith(FakeFileStorage.LinkPrefix, record.View.Company.LogoUrl, StringComparison.Ordinal);
        Assert.Equal((null, null, null), (record.View.ApprovedOn, record.View.NotApprovedOn, record.View.CustomerComment));

        var state = (await PublicStateAsync(token))!;
        Assert.Equal(new PublicEstimateState(EstimateStatus.Draft, record.LinkExpiresAt, 0), state);
    }

    [Fact]
    public async Task The_public_read_shows_a_renamed_Job_without_a_new_version()
    {
        var seed = await SeedAsync();
        var (_, estimate) = await CreateAsync(seed.Provider.Id, seed.JobId, Valve);
        var (_, token, _) = await GenerateAsync(seed.Provider.Id, estimate.Id, DateTimeOffset.UtcNow);
        await using (var dbContext = await CreateContextAsync(currentProviderId: null))
        {
            await dbContext.Database.ExecuteSqlAsync($"UPDATE Jobs SET Description = 'Renamed job' WHERE Id = {seed.JobId}");
        }

        var record = (await PublicReadAsync(token))!;

        Assert.Equal(("Renamed job", 0), (record.View.JobTitle, record.View.Version));
    }

    [Fact]
    public async Task The_public_read_and_the_version_poll_return_the_stored_version()
    {
        var seed = await SeedAsync();
        var (_, estimate) = await CreateAsync(seed.Provider.Id, seed.JobId, Valve);
        var (_, token, _) = await GenerateAsync(seed.Provider.Id, estimate.Id, DateTimeOffset.UtcNow);
        await using (var dbContext = await CreateContextAsync(currentProviderId: null))
        {
            await dbContext.Database.ExecuteSqlAsync($"UPDATE Estimates SET Version = 5 WHERE Id = {estimate.Id}");
        }

        Assert.Equal(5, (await PublicReadAsync(token))!.View.Version);
        Assert.Equal(5, (await PublicStateAsync(token))!.Version);
    }

    [Fact]
    public async Task The_public_read_misses_an_unknown_token_and_one_that_differs_in_case()
    {
        var seed = await SeedAsync();
        var (_, estimate) = await CreateAsync(seed.Provider.Id, seed.JobId, Valve);
        var (_, token, _) = await GenerateAsync(seed.Provider.Id, estimate.Id, DateTimeOffset.UtcNow);
        var swapped = new string([.. token.Select(character => char.IsAsciiLetterLower(character) ? char.ToUpperInvariant(character) : char.ToLowerInvariant(character))]);

        Assert.Null(await PublicReadAsync(swapped));
        Assert.Null(await PublicStateAsync(swapped));
        Assert.Null(await PublicReadAsync(EstimateLinkToken.New()));
    }

    [Fact]
    public async Task The_public_read_returns_a_Canceled_Estimate_with_its_status_and_no_link_time_and_misses_a_deleted_one()
    {
        var seed = await SeedAsync();
        var (_, estimate) = await CreateAsync(seed.Provider.Id, seed.JobId, Valve);
        var (_, token, _) = await GenerateAsync(seed.Provider.Id, estimate.Id, DateTimeOffset.UtcNow);
        await ChangeJobAsync(seed.Provider.Id, seed.JobId, job => job.Cancel(new DateOnly(2026, 12, 1)));

        var state = (await PublicStateAsync(token))!;

        Assert.Equal((EstimateStatus.Canceled, null), (state.Status, state.LinkExpiresAt));
        await using (var dbContext = await CreateContextAsync(currentProviderId: null))
        {
            await dbContext.Database.ExecuteSqlAsync($"DELETE FROM EstimateLineItems WHERE EstimateId = {estimate.Id}");
            await dbContext.Database.ExecuteSqlAsync($"DELETE FROM Estimates WHERE Id = {estimate.Id}");
        }

        Assert.Null(await PublicReadAsync(token));
    }

    [Fact]
    public async Task The_public_read_gives_only_the_Estimate_of_the_token_not_another_Providers()
    {
        var first = await SeedAsync();
        var second = await SeedAsync();
        var (_, firstEstimate) = await CreateAsync(first.Provider.Id, first.JobId, Valve);
        var (_, secondEstimate) = await CreateAsync(second.Provider.Id, second.JobId, Labor);
        var (_, firstToken, _) = await GenerateAsync(first.Provider.Id, firstEstimate.Id, DateTimeOffset.UtcNow);
        await GenerateAsync(second.Provider.Id, secondEstimate.Id, DateTimeOffset.UtcNow);

        var record = (await PublicReadAsync(firstToken))!;

        Assert.Equal(["Valve"], record.View.Items.Select(item => item.Name));
        Assert.Equal(CatalogItemType.Material, record.View.Items.Single().Type);
    }

    private static async Task<PublicEstimateRecord?> PublicReadAsync(string token)
    {
        await using var dbContext = await CreateContextAsync(currentProviderId: null);
        return await new PublicEstimateReader(dbContext, new FakeFileStorage()).FindAsync(token, CancellationToken.None);
    }

    private static async Task<PublicEstimateState?> PublicStateAsync(string token)
    {
        await using var dbContext = await CreateContextAsync(currentProviderId: null);
        return await new PublicEstimateReader(dbContext, new FakeFileStorage()).FindStateAsync(token, CancellationToken.None);
    }
}