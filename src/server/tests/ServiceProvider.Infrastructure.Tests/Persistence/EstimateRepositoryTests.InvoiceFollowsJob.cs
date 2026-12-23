using Microsoft.EntityFrameworkCore;

using ServiceProvider.Application.Invoices;
using ServiceProvider.Domain.Estimates;
using ServiceProvider.Domain.Invoices;
using ServiceProvider.Infrastructure.Persistence;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Infrastructure.Tests.Persistence;

/// <summary>
/// The Invoice follows its Job on SQL Server (Story 5.4, Design Note 5.4-T1): Cancel job and Move to Active change the Invoice in
/// the Job's one save, and an Invoice changed by another save between the load and the save makes the whole status change lose, so
/// the Job stays as it was.
/// </summary>
public sealed partial class EstimateRepositoryTests
{
    [Fact]
    public async Task Cancel_and_Move_to_Active_change_the_Invoice_in_the_same_save_as_the_Job()
    {
        var (seed, invoiceId) = await ApprovedInvoiceAsync();
        var (_, token, _) = await GenerateInvoiceLinkAsync(seed.Provider.Id, invoiceId, DateTimeOffset.UtcNow);

        await ChangeJobAsync(seed.Provider.Id, seed.JobId, job => job.Cancel(new DateOnly(2026, 12, 1), TestDocumentDetails.Any));

        var canceled = (await ReadInvoiceAsync(seed.Provider.Id, invoiceId))!;
        Assert.Equal((InvoiceStatus.Canceled, null, null, 1), (canceled.Status, canceled.Link, canceled.LinkExpiresAt, canceled.Version));
        Assert.Equal(InvoiceStatus.Canceled, (await ReadJobAsync(seed.Provider.Id, seed.JobId))!.Invoice!.Status);

        await ChangeJobAsync(seed.Provider.Id, seed.JobId, job => job.MoveToActive());

        var pending = (await ReadInvoiceAsync(seed.Provider.Id, invoiceId))!;
        Assert.Equal((InvoiceStatus.Pending, null, null, 2, "I-0001"), (pending.Status, pending.Link, pending.LinkExpiresAt, pending.Version, pending.Number));
        var (save, again, _) = await GenerateInvoiceLinkAsync(seed.Provider.Id, invoiceId, DateTimeOffset.UtcNow);
        Assert.Equal((InvoiceSaveResult.Saved, token), (save, again));
    }

    [Fact]
    public async Task A_first_Invoice_Generate_saved_between_the_load_and_the_save_of_a_Job_cancel_makes_the_cancel_lose()
    {
        var (seed, invoiceId) = await ApprovedInvoiceAsync();
        await using var dbContext = await CreateContextAsync(seed.Provider.Id);
        var jobRepository = new JobRepository(dbContext);
        var stale = (await jobRepository.FindAsync(seed.JobId, CancellationToken.None))!;
        var (_, token, _) = await GenerateInvoiceLinkAsync(seed.Provider.Id, invoiceId, DateTimeOffset.UtcNow);
        stale.Cancel(new DateOnly(2026, 12, 1), TestDocumentDetails.Any);

        Assert.False(await jobRepository.SaveChangesAsync(CancellationToken.None));

        var read = (await ReadInvoiceAsync(seed.Provider.Id, invoiceId))!;
        Assert.Equal((InvoiceStatus.Pending, $"{BaseUrl}/i/{token}", 0), (read.Status, read.Link, read.Version));
        var job = (await ReadJobAsync(seed.Provider.Id, seed.JobId))!;
        Assert.Equal((Domain.Jobs.JobStatus.Active, EstimateStatus.Approved), (job.Status, job.Estimate!.Status));
        Assert.Equal(0, (await LoadJobAsync(seed.Provider.Id, seed.JobId)).Version);
    }

    // Edit and the status changes of an Invoice come later (5.7, 5.5), so the other save raises the Invoice's version with SQL.
    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task A_save_that_raised_the_Invoice_version_between_the_load_and_the_save_of_a_Job_status_change_makes_it_lose(bool moveToActive)
    {
        var (seed, invoiceId) = await ApprovedInvoiceAsync();
        if (moveToActive)
        {
            await ChangeJobAsync(seed.Provider.Id, seed.JobId, job => job.Cancel(new DateOnly(2026, 12, 1), TestDocumentDetails.Any));
        }

        var before = await LoadJobAsync(seed.Provider.Id, seed.JobId);
        var invoiceBefore = (await ReadInvoiceAsync(seed.Provider.Id, invoiceId))!;
        await using var dbContext = await CreateContextAsync(seed.Provider.Id);
        var jobRepository = new JobRepository(dbContext);
        var stale = (await jobRepository.FindAsync(seed.JobId, CancellationToken.None))!;
        await using (var other = await CreateContextAsync(currentProviderId: null))
        {
            await other.Database.ExecuteSqlAsync($"UPDATE Invoices SET Version = Version + 1 WHERE Id = {invoiceId}");
        }

        if (moveToActive)
        {
            stale.MoveToActive();
        }
        else
        {
            stale.Cancel(new DateOnly(2026, 12, 1), TestDocumentDetails.Any);
        }

        Assert.False(await jobRepository.SaveChangesAsync(CancellationToken.None));

        var job = await LoadJobAsync(seed.Provider.Id, seed.JobId);
        Assert.Equal((before.Status, before.Version), (job.Status, job.Version));
        var read = (await ReadInvoiceAsync(seed.Provider.Id, invoiceId))!;
        Assert.Equal((invoiceBefore.Status, invoiceBefore.Version + 1), (read.Status, read.Version));
    }
}