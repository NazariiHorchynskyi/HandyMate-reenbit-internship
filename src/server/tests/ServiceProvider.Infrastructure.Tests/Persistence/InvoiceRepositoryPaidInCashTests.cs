using Microsoft.EntityFrameworkCore;

using ServiceProvider.Application.Invoices;
using ServiceProvider.Domain.Invoices;
using ServiceProvider.Domain.Jobs;
using ServiceProvider.Infrastructure.Persistence;

using static ServiceProvider.Infrastructure.Tests.Persistence.DirectInvoiceTestData;

namespace ServiceProvider.Infrastructure.Tests.Persistence;

/// <summary>
/// Paid in cash on SQL Server (Story 5.9, Design Note 5.9-T1, decision 20): the signed-in repository finds the Invoice's Job and the
/// Provider's time zone, saves the Invoice (Paid, Cash) and the Job (Completed) in one save with no event, and a lost Version of
/// either saves nothing. Another Provider's Invoice and Job are never found.
/// </summary>
public sealed class InvoiceRepositoryPaidInCashTests
{
    [Fact]
    public async Task Paid_in_cash_saves_the_Invoice_Paid_in_Cash_and_the_Job_Completed_in_one_save_with_PaidAt_and_no_event()
    {
        var (seed, invoice) = await PendingInvoiceAsync();
        var now = new DateTimeOffset(2026, 12, 6, 7, 30, 0, TimeSpan.Zero);

        await using (var dbContext = await CreateContextAsync(seed.ProviderId))
        {
            var repository = new InvoiceRepository(dbContext);
            var tracked = (await repository.FindAsync(invoice.Id, CancellationToken.None))!;
            var timeZoneId = (await repository.FindTimeZoneAsync(tracked, CancellationToken.None))!;
            var job = (await repository.FindJobAsync(tracked, CancellationToken.None))!;
            Assert.Equal("America/Chicago", timeZoneId);
            tracked.PayInCash(now, timeZoneId);
            job.Complete(tracked.PaidOn!.Value);
            Assert.Equal(InvoiceSaveResult.Saved, await repository.SaveChangesAsync(CancellationToken.None));
        }

        var read = (await ReadInvoiceAsync(seed.ProviderId, invoice.Id))!;
        Assert.Equal((InvoiceStatus.Paid, new DateOnly(2026, 12, 6), PaymentMethod.Cash, 1), (read.Status, read.PaidOn, read.PaymentMethod, read.Version));
        var stored = await LoadJobAsync(seed.ProviderId, seed.JobId);
        Assert.Equal((JobStatus.Completed, new DateOnly(2026, 12, 6), 1), (stored.Status, stored.PaidOn, stored.Version));
        await using var plain = await CreateContextAsync(currentProviderId: null);
        Assert.Equal(0, await plain.Database.SqlQuery<int>($"SELECT COUNT(*) AS [Value] FROM InvoiceEvents WHERE InvoiceId = {invoice.Id}").SingleAsync());
        Assert.Equal(1, await plain.Database.SqlQuery<int>($"SELECT COUNT(*) AS [Value] FROM Invoices WHERE Id = {invoice.Id} AND PaidAt = {now} AND PaymentMethod = 'Cash'").SingleAsync());
    }

    [Fact]
    public async Task A_Job_changed_after_the_load_saves_nothing_and_the_Invoice_stays_Pending()
    {
        var (seed, invoice) = await PendingInvoiceAsync();
        await using var dbContext = await CreateContextAsync(seed.ProviderId);
        var repository = new InvoiceRepository(dbContext);
        await PayInMemoryAsync(repository, invoice.Id);
        await using (var plain = await CreateContextAsync(currentProviderId: null))
        {
            await plain.Database.ExecuteSqlAsync($"UPDATE Jobs SET Version = Version + 1 WHERE Id = {seed.JobId}");
        }

        Assert.Equal(InvoiceSaveResult.ChangedElsewhere, await repository.SaveChangesAsync(CancellationToken.None));

        Assert.Empty(dbContext.ChangeTracker.Entries());
        var read = (await ReadInvoiceAsync(seed.ProviderId, invoice.Id))!;
        Assert.Equal((InvoiceStatus.Pending, (PaymentMethod?)null), (read.Status, read.PaymentMethod));
        Assert.Equal(JobStatus.Active, (await LoadJobAsync(seed.ProviderId, seed.JobId)).Status);
    }

    [Fact]
    public async Task An_Invoice_paid_by_the_Customer_after_the_load_saves_nothing_so_one_payment_wins()
    {
        var (seed, invoice) = await PendingInvoiceAsync();
        await using var dbContext = await CreateContextAsync(seed.ProviderId);
        var repository = new InvoiceRepository(dbContext);
        await PayInMemoryAsync(repository, invoice.Id);
        await using (var plain = await CreateContextAsync(currentProviderId: null))
        {
            await plain.Database.ExecuteSqlAsync($"UPDATE Invoices SET Status = 'Paid', PaymentMethod = 'Online', Version = Version + 1 WHERE Id = {invoice.Id}");
            await plain.Database.ExecuteSqlAsync($"UPDATE Jobs SET Status = 'Completed', Version = Version + 1 WHERE Id = {seed.JobId}");
        }

        Assert.Equal(InvoiceSaveResult.ChangedElsewhere, await repository.SaveChangesAsync(CancellationToken.None));

        Assert.Equal(PaymentMethod.Online, (await ReadInvoiceAsync(seed.ProviderId, invoice.Id))!.PaymentMethod);
        Assert.Equal(1, (await LoadJobAsync(seed.ProviderId, seed.JobId)).Version);
    }

    [Fact]
    public async Task Another_Providers_Invoice_Job_and_time_zone_are_never_found()
    {
        var (_, invoice) = await PendingInvoiceAsync();
        var other = await SeedAsync();
        await using var dbContext = await CreateContextAsync(other.ProviderId);
        var repository = new InvoiceRepository(dbContext);

        Assert.Null(await repository.FindAsync(invoice.Id, CancellationToken.None));
        await using var owner = await CreateContextAsync(invoice.ProviderId);
        var tracked = (await new InvoiceRepository(owner).FindAsync(invoice.Id, CancellationToken.None))!;
        Assert.Null(await repository.FindJobAsync(tracked, CancellationToken.None));
        Assert.Null(await repository.FindTimeZoneAsync(tracked, CancellationToken.None));
    }

    private static async Task PayInMemoryAsync(InvoiceRepository repository, Guid invoiceId)
    {
        var tracked = (await repository.FindAsync(invoiceId, CancellationToken.None))!;
        var timeZoneId = (await repository.FindTimeZoneAsync(tracked, CancellationToken.None))!;
        var job = (await repository.FindJobAsync(tracked, CancellationToken.None))!;
        tracked.PayInCash(DateTimeOffset.UtcNow, timeZoneId);
        job.Complete(tracked.PaidOn!.Value);
    }

    private static async Task<(Seed Seed, Invoice Invoice)> PendingInvoiceAsync()
    {
        var seed = await SeedAsync();
        var (_, invoice) = await CreateAsync(seed.ProviderId, seed.JobId, Valve);
        return (seed, invoice);
    }
}