using Microsoft.EntityFrameworkCore;

using ServiceProvider.Application.Invoices;
using ServiceProvider.Domain.Invoices;
using ServiceProvider.Domain.Jobs;
using ServiceProvider.Infrastructure.Persistence;

using static ServiceProvider.Infrastructure.Tests.Persistence.DirectInvoiceTestData;

namespace ServiceProvider.Infrastructure.Tests.Persistence;

/// <summary>
/// The Customer's rejection on SQL Server (Story 5.10, Design Note 5.10/5.11-T1, decisions 1 and 4): the public repository saves the
/// rejection, its comment and one event in one save and does not touch the Job; of two answers loaded at the same version one wins
/// and the other saves nothing; an Invoice changed or deleted in between saves nothing.
/// </summary>
public sealed class PublicInvoiceRepositoryRejectTests
{
    private const string Comment = "Too much, sorry";

    [Fact]
    public async Task A_rejection_saves_the_Invoice_the_comment_and_one_event_in_one_save_and_leaves_the_Job_alone()
    {
        var (seed, invoice, token) = await LinkedInvoiceAsync();
        var now = new DateTimeOffset(2026, 12, 6, 7, 30, 0, TimeSpan.Zero);

        await using (var dbContext = await CreateContextAsync(currentProviderId: null))
        {
            var repository = new PublicInvoiceRepository(dbContext);
            var target = (await repository.FindByTokenAsync(token, CancellationToken.None))!;
            repository.AddEvent(target.Invoice.Reject(Comment, now, target.TimeZoneId));
            Assert.Equal(InvoiceSaveResult.Saved, await repository.SaveChangesAsync(CancellationToken.None));
        }

        var read = (await ReadInvoiceAsync(seed.ProviderId, invoice.Id))!;
        Assert.Equal((InvoiceStatus.Rejected, new DateOnly(2026, 12, 6), Comment, 1), (read.Status, read.RejectedOn, read.CustomerComment, read.Version));
        var events = await EventsAsync(invoice.Id);
        Assert.Equal([new EventRow("InvoiceRejected", seed.ProviderId, now, new DateOnly(2026, 12, 6), Comment)], events);
        var job = await LoadJobAsync(seed.ProviderId, seed.JobId);
        Assert.Equal((JobStatus.Active, 0), (job.Status, job.Version));
    }

    [Fact]
    public async Task Of_two_rejections_loaded_at_the_same_version_one_save_wins_and_the_other_saves_no_second_event()
    {
        var (_, invoice, token) = await LinkedInvoiceAsync();
        await using var first = await CreateContextAsync(currentProviderId: null);
        await using var second = await CreateContextAsync(currentProviderId: null);
        var firstRepository = new PublicInvoiceRepository(first);
        var secondRepository = new PublicInvoiceRepository(second);
        var firstTarget = (await firstRepository.FindByTokenAsync(token, CancellationToken.None))!;
        var secondTarget = (await secondRepository.FindByTokenAsync(token, CancellationToken.None))!;
        firstRepository.AddEvent(firstTarget.Invoice.Reject("First", DateTimeOffset.UtcNow, firstTarget.TimeZoneId));
        secondRepository.AddEvent(secondTarget.Invoice.Reject("Second", DateTimeOffset.UtcNow, secondTarget.TimeZoneId));

        Assert.Equal(InvoiceSaveResult.Saved, await firstRepository.SaveChangesAsync(CancellationToken.None));
        Assert.Equal(InvoiceSaveResult.ChangedElsewhere, await secondRepository.SaveChangesAsync(CancellationToken.None));

        Assert.Empty(second.ChangeTracker.Entries());
        var only = Assert.Single(await EventsAsync(invoice.Id));
        Assert.Equal("First", only.Comment);
    }

    [Fact]
    public async Task A_rejection_and_a_payment_loaded_at_the_same_version_save_one_answer_and_one_event()
    {
        var (seed, invoice, token) = await LinkedInvoiceAsync();
        await using var rejecting = await CreateContextAsync(currentProviderId: null);
        await using var paying = await CreateContextAsync(currentProviderId: null);
        var rejectRepository = new PublicInvoiceRepository(rejecting);
        var payRepository = new PublicInvoiceRepository(paying);
        var rejectTarget = (await rejectRepository.FindByTokenAsync(token, CancellationToken.None))!;
        var payTarget = (await payRepository.FindByTokenAsync(token, CancellationToken.None))!;
        rejectRepository.AddEvent(rejectTarget.Invoice.Reject(Comment, DateTimeOffset.UtcNow, rejectTarget.TimeZoneId));
        var job = (await new JobRepository(paying).FindToCompleteAsync(payTarget.Invoice.JobId, CancellationToken.None))!;
        payRepository.AddEvent(payTarget.Invoice.Pay(DateTimeOffset.UtcNow, payTarget.TimeZoneId, payTarget.Details));
        job.Complete(payTarget.Invoice.PaidOn!.Value);

        Assert.Equal(InvoiceSaveResult.Saved, await rejectRepository.SaveChangesAsync(CancellationToken.None));
        Assert.Equal(InvoiceSaveResult.ChangedElsewhere, await payRepository.SaveChangesAsync(CancellationToken.None));

        Assert.Equal("InvoiceRejected", Assert.Single(await EventsAsync(invoice.Id)).Type);
        Assert.Equal(JobStatus.Active, (await LoadJobAsync(seed.ProviderId, seed.JobId)).Status);
        Assert.Equal(InvoiceStatus.Rejected, (await ReadInvoiceAsync(seed.ProviderId, invoice.Id))!.Status);
    }

    [Fact]
    public async Task An_Invoice_changed_after_the_load_saves_no_rejection_and_no_event()
    {
        var (seed, invoice, token) = await LinkedInvoiceAsync();
        await using var dbContext = await CreateContextAsync(currentProviderId: null);
        var repository = new PublicInvoiceRepository(dbContext);
        var target = (await repository.FindByTokenAsync(token, CancellationToken.None))!;
        repository.AddEvent(target.Invoice.Reject(Comment, DateTimeOffset.UtcNow, target.TimeZoneId));
        await ExecuteAsync($"UPDATE Invoices SET Version = Version + 1 WHERE Id = {invoice.Id}");

        Assert.Equal(InvoiceSaveResult.ChangedElsewhere, await repository.SaveChangesAsync(CancellationToken.None));

        Assert.Empty(await EventsAsync(invoice.Id));
        Assert.Equal(InvoiceStatus.Pending, (await ReadInvoiceAsync(seed.ProviderId, invoice.Id))!.Status);
    }

    [Fact]
    public async Task An_Invoice_deleted_after_the_load_is_changed_elsewhere_and_saves_no_event()
    {
        var (_, invoice, token) = await LinkedInvoiceAsync();
        await using var dbContext = await CreateContextAsync(currentProviderId: null);
        var repository = new PublicInvoiceRepository(dbContext);
        var target = (await repository.FindByTokenAsync(token, CancellationToken.None))!;
        repository.AddEvent(target.Invoice.Reject(Comment, DateTimeOffset.UtcNow, target.TimeZoneId));
        await ExecuteAsync($"DELETE FROM InvoiceLineItems WHERE InvoiceId = {invoice.Id}");
        await ExecuteAsync($"DELETE FROM Invoices WHERE Id = {invoice.Id}");

        Assert.Equal(InvoiceSaveResult.ChangedElsewhere, await repository.SaveChangesAsync(CancellationToken.None));

        Assert.Empty(dbContext.ChangeTracker.Entries());
        Assert.Empty(await EventsAsync(invoice.Id));
    }

    [Fact]
    public async Task A_Rejected_Invoice_is_still_found_by_its_token_and_a_Revise_by_the_Provider_makes_it_Pending_again_with_the_comment_kept()
    {
        var (seed, invoice, token) = await LinkedInvoiceAsync();
        await using (var dbContext = await CreateContextAsync(currentProviderId: null))
        {
            var repository = new PublicInvoiceRepository(dbContext);
            var target = (await repository.FindByTokenAsync(token, CancellationToken.None))!;
            repository.AddEvent(target.Invoice.Reject(Comment, DateTimeOffset.UtcNow, target.TimeZoneId));
            Assert.Equal(InvoiceSaveResult.Saved, await repository.SaveChangesAsync(CancellationToken.None));
        }

        await using (var owned = await CreateContextAsync(seed.ProviderId))
        {
            var repository = new InvoiceRepository(owned);
            var provider = (await new ProviderRepository(owned).FindAsync(seed.ProviderId, CancellationToken.None))!;
            var stored = (await repository.FindAsync(invoice.Id, CancellationToken.None))!;
            stored.Revise(provider, DateTimeOffset.UtcNow, [Valve, Labor]);
            Assert.Equal(InvoiceSaveResult.Saved, await repository.SaveChangesAsync(CancellationToken.None));
        }

        // The comment is kept in storage; the read shows it only while RejectedOn is set (Design Note 5.10/5.11-T1, decision 8).
        var read = (await ReadInvoiceAsync(seed.ProviderId, invoice.Id))!;
        Assert.Equal((InvoiceStatus.Pending, null, null, 2), (read.Status, read.RejectedOn, read.CustomerComment, read.Version));
        Assert.Equal(Comment, await StoredCommentAsync(invoice.Id));
        Assert.Equal(2, await CountInvoiceLineItemsAsync(invoice.Id));
    }

    private static async Task<(Seed Seed, Invoice Invoice, string Token)> LinkedInvoiceAsync()
    {
        var seed = await SeedAsync();
        var (_, invoice) = await CreateAsync(seed.ProviderId, seed.JobId, Valve);
        await using var dbContext = await CreateContextAsync(seed.ProviderId);
        var repository = new InvoiceRepository(dbContext);
        var tracked = (await repository.FindAsync(invoice.Id, CancellationToken.None))!;
        tracked.GenerateLink(DateTimeOffset.UtcNow);
        Assert.Equal(InvoiceSaveResult.Saved, await repository.SaveChangesAsync(CancellationToken.None));
        return (seed, invoice, tracked.LinkToken!);
    }

    private static async Task ExecuteAsync(FormattableString sql)
    {
        await using var dbContext = await CreateContextAsync(currentProviderId: null);
        await dbContext.Database.ExecuteSqlAsync(sql);
    }

    private static async Task<string?> StoredCommentAsync(Guid invoiceId)
    {
        await using var dbContext = await CreateContextAsync(currentProviderId: null);
        return await dbContext.Database
            .SqlQuery<string?>($"SELECT CustomerComment AS [Value] FROM Invoices WHERE Id = {invoiceId}")
            .SingleAsync();
    }

    private static async Task<List<EventRow>> EventsAsync(Guid invoiceId)
    {
        await using var dbContext = await CreateContextAsync(currentProviderId: null);
        return await dbContext.Database
            .SqlQuery<EventRow>($"SELECT Type, ProviderId, OccurredAt, [On], Comment FROM InvoiceEvents WHERE InvoiceId = {invoiceId}")
            .ToListAsync();
    }

    private sealed record EventRow(string Type, Guid ProviderId, DateTimeOffset OccurredAt, DateOnly On, string? Comment);
}