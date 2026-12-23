using Microsoft.EntityFrameworkCore;

using ServiceProvider.Application.Estimates;
using ServiceProvider.Domain.Estimates;
using ServiceProvider.Infrastructure.Persistence;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Infrastructure.Tests.Persistence;

/// <summary>
/// The Customer's answer on SQL Server (Story 4.8, Design Note 4.8-T1): the public repository finds by token with no current
/// Provider, acts as the Estimate's Provider, saves the answer with its event in one save, keeps one answer of two at once, and
/// the readers return the stored answer.
/// </summary>
public sealed partial class EstimateRepositoryTests
{
    [Fact]
    public async Task The_public_repository_finds_by_token_with_no_current_Provider_and_saves_an_approval_with_one_event()
    {
        var (seed, estimate, token) = await LinkedDraftAsync();
        var now = new DateTimeOffset(2026, 12, 6, 7, 30, 0, TimeSpan.Zero);

        await using (var dbContext = await CreateContextAsync(currentProviderId: null))
        {
            var repository = new PublicEstimateRepository(dbContext);
            var target = (await repository.FindByTokenAsync(token, CancellationToken.None))!;
            Assert.Equal((estimate.Id, Chicago), (target.Estimate.Id, target.TimeZoneId));
            repository.AddEvent(target.Estimate.Approve(now, target.TimeZoneId, target.Details));
            Assert.Equal(EstimateSaveResult.Saved, await repository.SaveChangesAsync(CancellationToken.None));
        }

        var read = (await ReadAsync(seed.Provider.Id, estimate.Id))!;
        Assert.Equal((EstimateStatus.Approved, new DateOnly(2026, 12, 6), 1), (read.Status, read.ApprovedOn, read.Version));
        Assert.Equal(
            [new EventRow("EstimateApproved", seed.Provider.Id, now, new DateOnly(2026, 12, 6), null)],
            await EventsAsync(estimate.Id));
    }

    [Fact]
    public async Task A_rejection_is_stored_as_plain_text_and_every_reader_returns_the_answer()
    {
        var (seed, estimate, token) = await LinkedDraftAsync();
        const string Comment = "<b>Can you do $150?</b>\nThanks";

        await AnswerAsync(token, target => target.Estimate.Reject(Comment, DateTimeOffset.UtcNow, target.TimeZoneId));

        var read = (await ReadAsync(seed.Provider.Id, estimate.Id))!;
        Assert.Equal((EstimateStatus.NotApproved, (DateOnly?)null, Comment), (read.Status, read.ApprovedOn, read.CustomerComment));
        Assert.NotNull(read.NotApprovedOn);
        var view = (await PublicReadAsync(token))!.View;
        Assert.Equal((read.NotApprovedOn, (DateOnly?)null, Comment), (view.NotApprovedOn, view.ApprovedOn, view.CustomerComment));
        Assert.Equal(EstimateStatus.NotApproved, (await ReadJobAsync(seed.Provider.Id, seed.JobId))!.Estimate!.Status);
        Assert.Equal(Comment, Assert.Single(await EventsAsync(estimate.Id)).Comment);
    }

    [Fact]
    public async Task Of_two_answers_loaded_at_the_same_version_one_save_wins_and_the_other_is_changed_elsewhere()
    {
        var (_, estimate, token) = await LinkedDraftAsync();
        await using var first = await CreateContextAsync(currentProviderId: null);
        await using var second = await CreateContextAsync(currentProviderId: null);
        var firstRepository = new PublicEstimateRepository(first);
        var secondRepository = new PublicEstimateRepository(second);
        var firstTarget = (await firstRepository.FindByTokenAsync(token, CancellationToken.None))!;
        var secondTarget = (await secondRepository.FindByTokenAsync(token, CancellationToken.None))!;
        firstRepository.AddEvent(firstTarget.Estimate.Approve(DateTimeOffset.UtcNow, firstTarget.TimeZoneId, firstTarget.Details));
        secondRepository.AddEvent(secondTarget.Estimate.Reject("Too much", DateTimeOffset.UtcNow, secondTarget.TimeZoneId));

        Assert.Equal(EstimateSaveResult.Saved, await firstRepository.SaveChangesAsync(CancellationToken.None));
        Assert.Equal(EstimateSaveResult.ChangedElsewhere, await secondRepository.SaveChangesAsync(CancellationToken.None));

        Assert.Empty(second.ChangeTracker.Entries());
        Assert.Equal("EstimateApproved", Assert.Single(await EventsAsync(estimate.Id)).Type);
        Assert.Equal(EstimateStatus.Approved, (await secondRepository.FindByTokenAsync(token, CancellationToken.None))!.Estimate.Status);
    }

    [Fact]
    public async Task An_answer_to_a_Draft_deleted_after_its_lookup_is_changed_elsewhere_and_saves_no_event()
    {
        var (seed, estimate, token) = await LinkedDraftAsync();
        await using var dbContext = await CreateContextAsync(currentProviderId: null);
        var repository = new PublicEstimateRepository(dbContext);
        var target = (await repository.FindByTokenAsync(token, CancellationToken.None))!;
        repository.AddEvent(target.Estimate.Approve(DateTimeOffset.UtcNow, target.TimeZoneId, target.Details));
        await using (var provider = await CreateContextAsync(seed.Provider.Id))
        {
            await provider.Estimates.Where(row => row.Id == estimate.Id).ExecuteDeleteAsync();
        }

        Assert.Equal(EstimateSaveResult.ChangedElsewhere, await repository.SaveChangesAsync(CancellationToken.None));

        Assert.Empty(dbContext.ChangeTracker.Entries());
        Assert.Empty(await EventsAsync(estimate.Id));
    }

    [Fact]
    public async Task The_acting_context_still_refuses_a_change_to_another_Providers_row()
    {
        var (_, _, token) = await LinkedDraftAsync();
        var other = await SeedAsync();
        await using var dbContext = await CreateContextAsync(currentProviderId: null);
        var repository = new PublicEstimateRepository(dbContext);
        Assert.NotNull(await repository.FindByTokenAsync(token, CancellationToken.None));
        var otherCustomer = await dbContext.Customers.IgnoreQueryFilters([AppDbContext.ProviderIsolationFilter])
            .SingleAsync(customer => customer.Id == other.CustomerId);
        otherCustomer.Archive(DateTimeOffset.UtcNow);

        await Assert.ThrowsAsync<InvalidOperationException>(() => repository.SaveChangesAsync(CancellationToken.None));
    }

    [Fact]
    public async Task The_public_repository_misses_an_unknown_token_and_one_that_differs_in_case()
    {
        var (_, _, token) = await LinkedDraftAsync();
        var swapped = new string([.. token.Select(character => char.IsAsciiLetterLower(character) ? char.ToUpperInvariant(character) : char.ToLowerInvariant(character))]);
        await using var dbContext = await CreateContextAsync(currentProviderId: null);
        var repository = new PublicEstimateRepository(dbContext);

        Assert.Null(await repository.FindByTokenAsync(swapped, CancellationToken.None));
        Assert.Null(await repository.FindByTokenAsync(DocumentLinkToken.New(), CancellationToken.None));
    }

    // Story 4.12 (Design Note 4.12-T1): an answer, Cancel job and Move to Active leave a Draft with events; Delete job removes the
    // Estimate, its Line items and its events in one save (the events by the database's ON DELETE CASCADE), and the token is gone.
    [Fact]
    public async Task A_Job_whose_Draft_has_events_from_an_answer_before_Move_to_Active_is_removed_with_its_Estimate_Line_items_and_events()
    {
        var (seed, estimate, token) = await LinkedDraftAsync();
        await AnswerAsync(token, target => target.Estimate.Approve(DateTimeOffset.UtcNow, target.TimeZoneId, target.Details));
        await ChangeJobAsync(seed.Provider.Id, seed.JobId, job => job.Cancel(new DateOnly(2026, 12, 1), TestDocumentDetails.Any));
        await ChangeJobAsync(seed.Provider.Id, seed.JobId, job => job.MoveToActive());
        Assert.Single(await EventsAsync(estimate.Id));
        Assert.True((await ReadJobAsync(seed.Provider.Id, seed.JobId))!.HasDraftDocuments);

        await using (var dbContext = await CreateContextAsync(seed.Provider.Id))
        {
            var repository = new JobRepository(dbContext);
            var stored = (await repository.FindAsync(seed.JobId, CancellationToken.None))!;
            stored.GuardDelete();
            repository.Remove(stored);
            Assert.True(await repository.SaveChangesAsync(CancellationToken.None));
        }

        Assert.Null(await ReadJobAsync(seed.Provider.Id, seed.JobId));
        Assert.Equal(0, await CountEstimatesAsync(seed.Provider.Id));
        Assert.Equal(0, await CountLineItemsAsync(estimate.Id));
        Assert.Empty(await EventsAsync(estimate.Id));
        Assert.Null(await PublicReadAsync(token));
    }

    private static async Task<(Seed Seed, Estimate Estimate, string Token)> LinkedDraftAsync()
    {
        var seed = await SeedAsync();
        var (_, estimate) = await CreateAsync(seed.Provider.Id, seed.JobId, Valve);
        var (_, token, _) = await GenerateAsync(seed.Provider.Id, estimate.Id, DateTimeOffset.UtcNow);
        return (seed, estimate, token);
    }

    private static async Task AnswerAsync(string token, Func<Application.Estimates.PublicEstimates.PublicEstimateTarget, EstimateEvent> answer)
    {
        await using var dbContext = await CreateContextAsync(currentProviderId: null);
        var repository = new PublicEstimateRepository(dbContext);
        repository.AddEvent(answer((await repository.FindByTokenAsync(token, CancellationToken.None))!));
        Assert.Equal(EstimateSaveResult.Saved, await repository.SaveChangesAsync(CancellationToken.None));
    }

    private static async Task<List<EventRow>> EventsAsync(Guid estimateId)
    {
        await using var dbContext = await CreateContextAsync(currentProviderId: null);
        return await dbContext.Database
            .SqlQuery<EventRow>($"SELECT Type, ProviderId, OccurredAt, [On], Comment FROM EstimateEvents WHERE EstimateId = {estimateId}")
            .ToListAsync();
    }

    private sealed record EventRow(string Type, Guid ProviderId, DateTimeOffset OccurredAt, DateOnly On, string? Comment);
}