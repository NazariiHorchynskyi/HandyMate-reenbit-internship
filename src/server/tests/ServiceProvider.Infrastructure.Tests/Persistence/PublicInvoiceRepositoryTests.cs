using Microsoft.EntityFrameworkCore;

using ServiceProvider.Application.Invoices;
using ServiceProvider.Domain.Estimates;
using ServiceProvider.Domain.Invoices;
using ServiceProvider.Domain.Jobs;
using ServiceProvider.Infrastructure.Persistence;

using static ServiceProvider.Infrastructure.Tests.Persistence.DirectInvoiceTestData;

namespace ServiceProvider.Infrastructure.Tests.Persistence;

/// <summary>
/// The Customer's payment on SQL Server (Story 5.9, Design Note 5.9-T1): the public repository finds by token with no current
/// Provider, acts as the Invoice's Provider, saves the payment, the Job and the event in one save, keeps one payment of two at once,
/// and a Job or Invoice changed or deleted in between saves nothing.
/// </summary>
public sealed class PublicInvoiceRepositoryTests
{
    [Fact]
    public async Task The_public_repository_finds_by_token_with_no_current_Provider_and_saves_the_payment_the_Job_and_one_event_in_one_save()
    {
        var (seed, invoice, token) = await LinkedInvoiceAsync();
        var now = new DateTimeOffset(2026, 12, 6, 7, 30, 0, TimeSpan.Zero);

        await using (var dbContext = await CreateContextAsync(currentProviderId: null))
        {
            var repository = new PublicInvoiceRepository(dbContext);
            var target = (await repository.FindByTokenAsync(token, CancellationToken.None))!;
            Assert.Equal((invoice.Id, "America/Chicago"), (target.Invoice.Id, target.TimeZoneId));
            var job = (await new JobRepository(dbContext).FindToCompleteAsync(target.Invoice.JobId, CancellationToken.None))!;
            repository.AddEvent(target.Invoice.Pay(now, target.TimeZoneId, target.Details));
            job.Complete(target.Invoice.PaidOn!.Value);
            Assert.Equal(InvoiceSaveResult.Saved, await repository.SaveChangesAsync(CancellationToken.None));
        }

        var read = (await ReadInvoiceAsync(seed.ProviderId, invoice.Id))!;
        Assert.Equal((InvoiceStatus.Paid, new DateOnly(2026, 12, 6), 1), (read.Status, read.PaidOn, read.Version));
        Assert.Equal(now, await PaidAtAsync(invoice.Id));
        var storedJob = await LoadJobAsync(seed.ProviderId, seed.JobId);
        Assert.Equal((JobStatus.Completed, new DateOnly(2026, 12, 6), 1), (storedJob.Status, storedJob.PaidOn, storedJob.Version));
        Assert.Equal(
            [new EventRow("InvoicePaid", seed.ProviderId, now, new DateOnly(2026, 12, 6))],
            await EventsAsync(invoice.Id));
        var job2 = (await ReadJobAsync(seed.ProviderId, seed.JobId))!;
        Assert.Equal(InvoiceStatus.Paid, job2.Invoice!.Status);
    }

    [Fact]
    public async Task Of_two_payments_loaded_at_the_same_version_one_save_wins_and_the_other_is_changed_elsewhere_with_no_second_event()
    {
        var (_, invoice, token) = await LinkedInvoiceAsync();
        await using var first = await CreateContextAsync(currentProviderId: null);
        await using var second = await CreateContextAsync(currentProviderId: null);
        var firstRepository = new PublicInvoiceRepository(first);
        var secondRepository = new PublicInvoiceRepository(second);
        var firstTarget = (await firstRepository.FindByTokenAsync(token, CancellationToken.None))!;
        var secondTarget = (await secondRepository.FindByTokenAsync(token, CancellationToken.None))!;
        await PayAsync(first, firstRepository, firstTarget);
        await PayAsync(second, secondRepository, secondTarget);

        Assert.Equal(InvoiceSaveResult.Saved, await firstRepository.SaveChangesAsync(CancellationToken.None));
        Assert.Equal(InvoiceSaveResult.ChangedElsewhere, await secondRepository.SaveChangesAsync(CancellationToken.None));

        Assert.Empty(second.ChangeTracker.Entries());
        Assert.Single(await EventsAsync(invoice.Id));
        Assert.Equal(InvoiceStatus.Paid, (await secondRepository.FindByTokenAsync(token, CancellationToken.None))!.Invoice.Status);
    }

    [Fact]
    public async Task A_Job_changed_after_the_load_saves_nothing_and_no_event()
    {
        var (seed, invoice, token) = await LinkedInvoiceAsync();
        await using var dbContext = await CreateContextAsync(currentProviderId: null);
        var repository = new PublicInvoiceRepository(dbContext);
        var target = (await repository.FindByTokenAsync(token, CancellationToken.None))!;
        await PayAsync(dbContext, repository, target);
        await ExecuteAsync($"UPDATE Jobs SET Version = Version + 1 WHERE Id = {seed.JobId}");

        Assert.Equal(InvoiceSaveResult.ChangedElsewhere, await repository.SaveChangesAsync(CancellationToken.None));

        Assert.Empty(dbContext.ChangeTracker.Entries());
        Assert.Empty(await EventsAsync(invoice.Id));
        Assert.Equal(InvoiceStatus.Pending, (await ReadInvoiceAsync(seed.ProviderId, invoice.Id))!.Status);
        Assert.Equal(JobStatus.Active, (await LoadJobAsync(seed.ProviderId, seed.JobId)).Status);
    }

    [Fact]
    public async Task An_Invoice_changed_after_the_load_saves_nothing_and_no_event()
    {
        var (seed, invoice, token) = await LinkedInvoiceAsync();
        await using var dbContext = await CreateContextAsync(currentProviderId: null);
        var repository = new PublicInvoiceRepository(dbContext);
        var target = (await repository.FindByTokenAsync(token, CancellationToken.None))!;
        await PayAsync(dbContext, repository, target);
        await ExecuteAsync($"UPDATE Invoices SET Version = Version + 1 WHERE Id = {invoice.Id}");

        Assert.Equal(InvoiceSaveResult.ChangedElsewhere, await repository.SaveChangesAsync(CancellationToken.None));

        Assert.Empty(await EventsAsync(invoice.Id));
        Assert.Equal(JobStatus.Active, (await LoadJobAsync(seed.ProviderId, seed.JobId)).Status);
    }

    [Fact]
    public async Task An_Invoice_deleted_after_the_load_is_changed_elsewhere_and_saves_no_event()
    {
        var (seed, invoice, token) = await LinkedInvoiceAsync();
        await using var dbContext = await CreateContextAsync(currentProviderId: null);
        var repository = new PublicInvoiceRepository(dbContext);
        var target = (await repository.FindByTokenAsync(token, CancellationToken.None))!;
        await PayAsync(dbContext, repository, target);
        await ExecuteAsync($"DELETE FROM InvoiceLineItems WHERE InvoiceId = {invoice.Id}");
        await ExecuteAsync($"DELETE FROM Invoices WHERE Id = {invoice.Id}");

        Assert.Equal(InvoiceSaveResult.ChangedElsewhere, await repository.SaveChangesAsync(CancellationToken.None));

        Assert.Empty(dbContext.ChangeTracker.Entries());
        Assert.Empty(await EventsAsync(invoice.Id));
        Assert.Equal(JobStatus.Active, (await LoadJobAsync(seed.ProviderId, seed.JobId)).Status);
        Assert.Null(await repository.FindByTokenAsync(token, CancellationToken.None));
    }

    [Fact]
    public async Task The_acting_context_still_refuses_a_change_to_another_Providers_row()
    {
        var (_, _, token) = await LinkedInvoiceAsync();
        var other = await SeedAsync();
        await using var dbContext = await CreateContextAsync(currentProviderId: null);
        var repository = new PublicInvoiceRepository(dbContext);
        Assert.NotNull(await repository.FindByTokenAsync(token, CancellationToken.None));
        var otherCustomer = await dbContext.Customers.IgnoreQueryFilters([AppDbContext.ProviderIsolationFilter])
            .SingleAsync(customer => customer.Id == other.CustomerId);
        otherCustomer.Archive(DateTimeOffset.UtcNow);

        await Assert.ThrowsAsync<InvalidOperationException>(() => repository.SaveChangesAsync(CancellationToken.None));
    }

    [Fact]
    public async Task The_Job_of_another_Provider_is_never_found_and_the_public_repository_misses_an_unknown_token_and_one_that_differs_in_case()
    {
        var (_, _, token) = await LinkedInvoiceAsync();
        var other = await SeedAsync();
        var swapped = new string([.. token.Select(character => char.IsAsciiLetterLower(character) ? char.ToUpperInvariant(character) : char.ToLowerInvariant(character))]);
        await using var dbContext = await CreateContextAsync(currentProviderId: null);
        var repository = new PublicInvoiceRepository(dbContext);

        Assert.Null(await repository.FindByTokenAsync(swapped, CancellationToken.None));
        Assert.Null(await repository.FindByTokenAsync(DocumentLinkToken.New(), CancellationToken.None));

        var target = (await repository.FindByTokenAsync(token, CancellationToken.None))!;
        Assert.Null(await new JobRepository(dbContext).FindToCompleteAsync(other.JobId, CancellationToken.None));
        Assert.NotNull(await new JobRepository(dbContext).FindToCompleteAsync(target.Invoice.JobId, CancellationToken.None));
    }

    // The tracked Invoice keeps the values read before: Forget makes the next find read the row as it is now.
    [Fact]
    public async Task Forget_makes_the_next_find_read_the_Invoice_as_it_is_now()
    {
        var (_, invoice, token) = await LinkedInvoiceAsync();
        await using var dbContext = await CreateContextAsync(currentProviderId: null);
        var repository = new PublicInvoiceRepository(dbContext);
        var first = (await repository.FindByTokenAsync(token, CancellationToken.None))!;
        await ExecuteAsync($"UPDATE Invoices SET Status = 'Canceled', Version = Version + 1 WHERE Id = {invoice.Id}");

        Assert.Equal(InvoiceStatus.Pending, (await repository.FindByTokenAsync(token, CancellationToken.None))!.Invoice.Status);

        repository.Forget();
        var again = (await repository.FindByTokenAsync(token, CancellationToken.None))!;
        Assert.Equal(InvoiceStatus.Canceled, again.Invoice.Status);
        Assert.NotSame(first.Invoice, again.Invoice);
    }

    // Pays in memory (the Invoice, the Job and the event are tracked); the caller saves.
    private static async Task PayAsync(AppDbContext dbContext, PublicInvoiceRepository repository, Application.Invoices.PublicInvoices.PublicInvoiceTarget target)
    {
        var job = (await new JobRepository(dbContext).FindToCompleteAsync(target.Invoice.JobId, CancellationToken.None))!;
        repository.AddEvent(target.Invoice.Pay(DateTimeOffset.UtcNow, target.TimeZoneId, target.Details));
        job.Complete(target.Invoice.PaidOn!.Value);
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

    private static async Task<DateTimeOffset?> PaidAtAsync(Guid invoiceId)
    {
        await using var dbContext = await CreateContextAsync(currentProviderId: null);
        return await dbContext.Database.SqlQuery<DateTimeOffset?>($"SELECT PaidAt AS [Value] FROM Invoices WHERE Id = {invoiceId}").SingleAsync();
    }

    private static async Task<List<EventRow>> EventsAsync(Guid invoiceId)
    {
        await using var dbContext = await CreateContextAsync(currentProviderId: null);
        return await dbContext.Database
            .SqlQuery<EventRow>($"SELECT Type, ProviderId, OccurredAt, [On] FROM InvoiceEvents WHERE InvoiceId = {invoiceId}")
            .ToListAsync();
    }

    private sealed record EventRow(string Type, Guid ProviderId, DateTimeOffset OccurredAt, DateOnly On);
}