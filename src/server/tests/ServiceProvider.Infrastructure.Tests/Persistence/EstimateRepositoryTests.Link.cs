using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

using ServiceProvider.Application.Estimates;
using ServiceProvider.Infrastructure.Client;
using ServiceProvider.Infrastructure.Persistence;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Infrastructure.Tests.Persistence;

/// <summary>
/// The Estimate link on SQL Server (Story 4.6, Design Note 4.6-T1): the token and its time are stored and read back as the
/// full link while it works; the token is unique and case-sensitive; a double tap keeps one token; Edit keeps it, Delete
/// removes it, Cancel and Move to Active clear its time; a first Generate between the load and the save of an edit, a delete or
/// a cancel makes that save lose.
/// </summary>
public sealed partial class EstimateRepositoryTests
{
    private const string BaseUrl = "https://app.example.com";

    private static readonly ClientLinkBuilder LinkBuilder = new(Options.Create(new ClientOptions { BaseUrl = BaseUrl }));

    [Fact]
    public async Task A_generated_link_is_stored_and_read_back_as_the_full_link_with_its_time_and_the_version_stays()
    {
        var seed = await SeedAsync();
        var (_, estimate) = await CreateAsync(seed.Provider.Id, seed.JobId, Valve);
        var before = (await ReadAsync(seed.Provider.Id, estimate.Id))!;
        Assert.Equal((null, null), (before.Link, before.LinkExpiresAt));
        var now = new DateTimeOffset(2026, 12, 4, 15, 0, 0, TimeSpan.Zero).AddTicks(1234567);

        var (save, token, expiresAt) = await GenerateAsync(seed.Provider.Id, estimate.Id, now);

        Assert.Equal(EstimateSaveResult.Saved, save);
        Assert.Matches("^[A-Za-z0-9_-]{22}$", token);
        Assert.Equal(now.AddDays(7), expiresAt);
        var read = (await ReadAsync(seed.Provider.Id, estimate.Id, new FixedTimeProvider(now.AddDays(1))))!;
        Assert.Equal($"{BaseUrl}/e/{token}", read.Link);
        Assert.Equal(now.AddDays(7), read.LinkExpiresAt);
        Assert.Equal((0, "E-0001", Domain.Estimates.EstimateStatus.Draft), (read.Version, read.Number, read.Status));
        Assert.Null(read.ApprovedOn);
        Assert.Null(read.CustomerComment);
    }

    [Fact]
    public async Task The_read_has_no_link_once_its_time_has_passed_but_keeps_the_time()
    {
        var seed = await SeedAsync();
        var (_, estimate) = await CreateAsync(seed.Provider.Id, seed.JobId, Valve);
        var now = new DateTimeOffset(2026, 12, 4, 15, 0, 0, TimeSpan.Zero);
        await GenerateAsync(seed.Provider.Id, estimate.Id, now);

        var justBefore = (await ReadAsync(seed.Provider.Id, estimate.Id, new FixedTimeProvider(now.AddDays(7).AddTicks(-1))))!;
        var atExpiry = (await ReadAsync(seed.Provider.Id, estimate.Id, new FixedTimeProvider(now.AddDays(7))))!;

        Assert.NotNull(justBefore.Link);
        Assert.Null(atExpiry.Link);
        Assert.Equal(now.AddDays(7), atExpiry.LinkExpiresAt);
    }

    [Fact]
    public async Task Two_Estimates_cannot_share_a_token()
    {
        var seed = await SeedAsync();
        var (_, first) = await CreateAsync(seed.Provider.Id, seed.JobId, Valve);
        var (_, second) = await CreateAsync(seed.Provider.Id, await SaveJobAsync(seed.Provider.Id, seed.CustomerId), Valve);
        var (_, token, _) = await GenerateAsync(seed.Provider.Id, first.Id, DateTimeOffset.UtcNow);
        await using var dbContext = await CreateContextAsync(currentProviderId: null);

        var exception = await Assert.ThrowsAsync<SqlException>(() =>
            dbContext.Database.ExecuteSqlAsync($"UPDATE Estimates SET LinkToken = {token} WHERE Id = {second.Id}"));

        Assert.Contains("IX_Estimates_LinkToken", exception.Message, StringComparison.Ordinal);
    }

    [Fact]
    public async Task Tokens_that_differ_only_in_case_are_two_tokens()
    {
        var seed = await SeedAsync();
        var (_, first) = await CreateAsync(seed.Provider.Id, seed.JobId, Valve);
        var (_, second) = await CreateAsync(seed.Provider.Id, await SaveJobAsync(seed.Provider.Id, seed.CustomerId), Valve);
        var lower = $"abcdefghijklmnopqrst{Guid.NewGuid():N}"[..22];
        var upper = lower.ToUpperInvariant();
        await using var dbContext = await CreateContextAsync(currentProviderId: null);

        await dbContext.Database.ExecuteSqlAsync($"UPDATE Estimates SET LinkToken = {lower} WHERE Id = {first.Id}");
        await dbContext.Database.ExecuteSqlAsync($"UPDATE Estimates SET LinkToken = {upper} WHERE Id = {second.Id}");

        var found = await dbContext.Database
            .SqlQuery<Guid>($"SELECT Id AS [Value] FROM Estimates WHERE LinkToken = {upper}")
            .ToListAsync();
        Assert.Equal([second.Id], found);
    }

    [Fact]
    public async Task Two_first_Generates_read_at_the_same_time_keep_one_token()
    {
        var seed = await SeedAsync();
        var (_, estimate) = await CreateAsync(seed.Provider.Id, seed.JobId, Valve);
        await using var firstContext = await CreateContextAsync(seed.Provider.Id);
        await using var secondContext = await CreateContextAsync(seed.Provider.Id);
        var firstRepository = new EstimateRepository(firstContext);
        var secondRepository = new EstimateRepository(secondContext);
        var first = (await firstRepository.FindAsync(estimate.Id, CancellationToken.None))!;
        var second = (await secondRepository.FindAsync(estimate.Id, CancellationToken.None))!;
        first.GenerateLink(DateTimeOffset.UtcNow);
        second.GenerateLink(DateTimeOffset.UtcNow);

        Assert.Equal(EstimateSaveResult.Saved, await firstRepository.SaveChangesAsync(CancellationToken.None));
        Assert.Equal(EstimateSaveResult.ChangedElsewhere, await secondRepository.SaveChangesAsync(CancellationToken.None));

        var read = (await ReadAsync(seed.Provider.Id, estimate.Id))!;
        Assert.Equal($"{BaseUrl}/e/{first.LinkToken}", read.Link);
        Assert.Equal(0, read.Version);
    }

    [Fact]
    public async Task An_edit_after_Generate_keeps_the_link()
    {
        var seed = await SeedAsync();
        var (_, estimate) = await CreateAsync(seed.Provider.Id, seed.JobId, Valve);
        var (_, token, expiresAt) = await GenerateAsync(seed.Provider.Id, estimate.Id, DateTimeOffset.UtcNow);

        await using (var dbContext = await CreateContextAsync(seed.Provider.Id))
        {
            var repository = new EstimateRepository(dbContext);
            var provider = (await new ProviderRepository(dbContext).FindAsync(seed.Provider.Id, CancellationToken.None))!;
            var stored = (await repository.FindAsync(estimate.Id, CancellationToken.None))!;
            stored.Update(provider, DateTimeOffset.UtcNow, [Labor]);
            Assert.Equal(EstimateSaveResult.Saved, await repository.SaveChangesAsync(CancellationToken.None));
        }

        var read = (await ReadAsync(seed.Provider.Id, estimate.Id))!;
        Assert.Equal(($"{BaseUrl}/e/{token}", expiresAt, 1), (read.Link, read.LinkExpiresAt, read.Version));
    }

    [Fact]
    public async Task A_delete_after_Generate_leaves_no_Estimate_with_the_token()
    {
        var seed = await SeedAsync();
        var (_, estimate) = await CreateAsync(seed.Provider.Id, seed.JobId, Valve);
        var (_, token, _) = await GenerateAsync(seed.Provider.Id, estimate.Id, DateTimeOffset.UtcNow);

        await using (var dbContext = await CreateContextAsync(seed.Provider.Id))
        {
            var repository = new EstimateRepository(dbContext);
            repository.Remove((await repository.FindAsync(estimate.Id, CancellationToken.None))!);
            Assert.Equal(EstimateSaveResult.Saved, await repository.SaveChangesAsync(CancellationToken.None));
        }

        await using var all = await CreateContextAsync(currentProviderId: null);
        Assert.Equal(0, await all.Database.SqlQuery<int>($"SELECT COUNT(*) AS [Value] FROM Estimates WHERE LinkToken = {token}").SingleAsync());
    }

    [Fact]
    public async Task Move_to_Active_saves_the_token_without_a_time_so_the_read_has_no_link()
    {
        var seed = await SeedAsync();
        var (_, estimate) = await CreateAsync(seed.Provider.Id, seed.JobId, Valve);
        var (_, token, _) = await GenerateAsync(seed.Provider.Id, estimate.Id, DateTimeOffset.UtcNow);
        await ChangeJobAsync(seed.Provider.Id, seed.JobId, job => job.Cancel(new DateOnly(2026, 12, 1), TestDocumentDetails.Any));

        await ChangeJobAsync(seed.Provider.Id, seed.JobId, job => job.MoveToActive());

        var read = (await ReadAsync(seed.Provider.Id, estimate.Id))!;
        Assert.Equal((null, null), (read.Link, read.LinkExpiresAt));
        await using var all = await CreateContextAsync(currentProviderId: null);
        Assert.Equal(1, await all.Database.SqlQuery<int>($"SELECT COUNT(*) AS [Value] FROM Estimates WHERE LinkToken = {token} AND LinkExpiresAt IS NULL").SingleAsync());
    }

    // Review of PR #426: a Canceled Estimate's link stops working at once.
    [Fact]
    public async Task Cancel_saves_the_token_without_a_time_so_the_read_has_no_link()
    {
        var seed = await SeedAsync();
        var (_, estimate) = await CreateAsync(seed.Provider.Id, seed.JobId, Valve);
        var (_, token, _) = await GenerateAsync(seed.Provider.Id, estimate.Id, DateTimeOffset.UtcNow);

        await ChangeJobAsync(seed.Provider.Id, seed.JobId, job => job.Cancel(new DateOnly(2026, 12, 1), TestDocumentDetails.Any));

        var read = (await ReadAsync(seed.Provider.Id, estimate.Id))!;
        Assert.Equal((Domain.Estimates.EstimateStatus.Canceled, null, null), (read.Status, read.Link, read.LinkExpiresAt));
        await using var all = await CreateContextAsync(currentProviderId: null);
        Assert.Equal(1, await all.Database.SqlQuery<int>($"SELECT COUNT(*) AS [Value] FROM Estimates WHERE LinkToken = {token} AND LinkExpiresAt IS NULL").SingleAsync());
    }

    // Review of PR #426: one clock reading per request; the reader decides the link at the moment it is given.
    [Fact]
    public async Task The_read_at_a_given_moment_decides_the_link_by_that_moment_and_not_by_the_clock()
    {
        var seed = await SeedAsync();
        var (_, estimate) = await CreateAsync(seed.Provider.Id, seed.JobId, Valve);
        var now = new DateTimeOffset(2026, 12, 4, 15, 0, 0, TimeSpan.Zero);
        var (_, token, expiresAt) = await GenerateAsync(seed.Provider.Id, estimate.Id, now);
        await using var dbContext = await CreateContextAsync(seed.Provider.Id);
        var reader = new EstimateReader(dbContext, new FakeFileStorage(), LinkBuilder, new FixedTimeProvider(expiresAt!.Value));

        var beforeExpiry = (await reader.GetAsync(estimate.Id, expiresAt.Value.AddTicks(-1), CancellationToken.None))!;
        var byTheClock = (await reader.GetAsync(estimate.Id, CancellationToken.None))!;

        Assert.Equal($"{BaseUrl}/e/{token}", beforeExpiry.Link);
        Assert.Null(byTheClock.Link);
    }

    // Review of PR #426: LinkToken is a concurrency token, so a first Generate saved between the load and the save of an edit,
    // a delete or a cancel makes that save lose (409 changed elsewhere). The Generate is kept.
    [Fact]
    public async Task A_first_Generate_saved_between_the_load_and_the_save_of_an_edit_makes_the_edit_changed_elsewhere()
    {
        var seed = await SeedAsync();
        var (_, estimate) = await CreateAsync(seed.Provider.Id, seed.JobId, Valve);
        await using var dbContext = await CreateContextAsync(seed.Provider.Id);
        var repository = new EstimateRepository(dbContext);
        var provider = (await new ProviderRepository(dbContext).FindAsync(seed.Provider.Id, CancellationToken.None))!;
        var stale = (await repository.FindAsync(estimate.Id, CancellationToken.None))!;
        var (_, token, _) = await GenerateAsync(seed.Provider.Id, estimate.Id, DateTimeOffset.UtcNow);
        stale.Update(provider, DateTimeOffset.UtcNow, [Labor]);

        Assert.Equal(EstimateSaveResult.ChangedElsewhere, await repository.SaveChangesAsync(CancellationToken.None));

        var read = (await ReadAsync(seed.Provider.Id, estimate.Id))!;
        Assert.Equal(($"{BaseUrl}/e/{token}", 0), (read.Link, read.Version));
        Assert.Equal(["Valve"], read.Items.Select(item => item.Name));
    }

    [Fact]
    public async Task A_first_Generate_saved_between_the_load_and_the_save_of_a_delete_makes_the_delete_changed_elsewhere()
    {
        var seed = await SeedAsync();
        var (_, estimate) = await CreateAsync(seed.Provider.Id, seed.JobId, Valve);
        await using var dbContext = await CreateContextAsync(seed.Provider.Id);
        var repository = new EstimateRepository(dbContext);
        var stale = (await repository.FindAsync(estimate.Id, CancellationToken.None))!;
        var (_, token, _) = await GenerateAsync(seed.Provider.Id, estimate.Id, DateTimeOffset.UtcNow);
        repository.Remove(stale);

        Assert.Equal(EstimateSaveResult.ChangedElsewhere, await repository.SaveChangesAsync(CancellationToken.None));

        Assert.Equal($"{BaseUrl}/e/{token}", (await ReadAsync(seed.Provider.Id, estimate.Id))!.Link);
    }

    [Fact]
    public async Task A_first_Generate_saved_between_the_load_and_the_save_of_a_Job_cancel_makes_the_cancel_lose()
    {
        var seed = await SeedAsync();
        var (_, estimate) = await CreateAsync(seed.Provider.Id, seed.JobId, Valve);
        await using var dbContext = await CreateContextAsync(seed.Provider.Id);
        var jobRepository = new JobRepository(dbContext);
        var stale = (await jobRepository.FindAsync(seed.JobId, CancellationToken.None))!;
        var (_, token, _) = await GenerateAsync(seed.Provider.Id, estimate.Id, DateTimeOffset.UtcNow);
        stale.Cancel(new DateOnly(2026, 12, 1), TestDocumentDetails.Any);

        Assert.False(await jobRepository.SaveChangesAsync(CancellationToken.None));

        var read = (await ReadAsync(seed.Provider.Id, estimate.Id))!;
        Assert.Equal((Domain.Estimates.EstimateStatus.Draft, $"{BaseUrl}/e/{token}"), (read.Status, read.Link));
        Assert.Equal(0, (await LoadJobAsync(seed.Provider.Id, seed.JobId)).Version);
    }

    private static async Task<(EstimateSaveResult Save, string Token, DateTimeOffset? ExpiresAt)> GenerateAsync(
        Guid providerId, Guid estimateId, DateTimeOffset utcNow)
    {
        await using var dbContext = await CreateContextAsync(providerId);
        var repository = new EstimateRepository(dbContext);
        var stored = (await repository.FindAsync(estimateId, CancellationToken.None))!;
        stored.GenerateLink(utcNow);
        return (await repository.SaveChangesAsync(CancellationToken.None), stored.LinkToken!, stored.LinkExpiresAt);
    }
}