using Microsoft.EntityFrameworkCore;

using ServiceProvider.Application.Estimates;
using ServiceProvider.Domain.Estimates;
using ServiceProvider.Domain.Invoices;
using ServiceProvider.Domain.Providers;
using ServiceProvider.Infrastructure.Persistence;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Infrastructure.Tests.Persistence;

/// <summary>
/// The Invoice made by an approval on SQL Server (Story 5.1, Design Note 5.1-T1): saved with the answer, its event and the
/// Provider's new Invoice number in one save; a lost save stores nothing and uses no number; the readers return it; a Pending
/// Invoice goes with its Job (decision 3).
/// </summary>
public sealed partial class EstimateRepositoryTests
{
    // 07:30 UTC on Dec 6 is 1:30 AM on Dec 6 in Chicago.
    private static readonly DateTimeOffset ApprovedAt = new(2026, 12, 6, 7, 30, 0, TimeSpan.Zero);

    [Fact]
    public async Task An_approval_saves_the_answer_its_event_the_Invoice_with_its_items_and_the_number_in_one_save_and_the_readers_return_it()
    {
        var seed = await SeedAsync();
        var (_, estimate) = await CreateAsync(seed.Provider.Id, seed.JobId, Valve, Labor);
        var (_, token, _) = await GenerateAsync(seed.Provider.Id, estimate.Id, DateTimeOffset.UtcNow);
        Assert.Null((await ReadJobAsync(seed.Provider.Id, seed.JobId))!.Invoice);

        await using (var approval = await PrepareApprovalAsync(token))
        {
            Assert.Equal(EstimateSaveResult.Saved, await approval.SaveAsync());
        }

        Assert.Equal((1, 1), ((await LoadProviderAsync(seed.Provider.Id)).LastInvoiceNumber, (await EventsAsync(estimate.Id)).Count));
        var job = (await ReadJobAsync(seed.Provider.Id, seed.JobId))!;
        var summary = job.Invoice!;
        Assert.Equal(("I-0001", InvoiceStatus.Pending, new DateOnly(2026, 12, 6), 178.49m, 0), (summary.Number, summary.Status, summary.CreatedOn, summary.Total, summary.Version));
        Assert.Equal(EstimateStatus.Approved, job.Estimate!.Status);

        var invoice = (await ReadInvoiceAsync(seed.Provider.Id, summary.Id))!;
        Assert.Equal(
            (seed.JobId, "Test Customer", "5552345678", "12 Main St", 170.50m, "Sales tax", 8.875m, 7.99m, 178.49m),
            (invoice.JobId, invoice.CustomerName, invoice.CustomerPhone, invoice.Address, invoice.Subtotal, invoice.TaxName, invoice.TaxRate, invoice.Tax, invoice.Total));
        Assert.Equal(
            [("Valve", 45.00m, true, 2), ("Labor", 80.50m, false, 1)],
            invoice.Items.Select(item => (item.Name, item.UnitPrice, item.Taxable, item.Quantity)));
        Assert.Null(await ReadInvoiceAsync((await SeedAsync()).Provider.Id, summary.Id));
    }

    [Fact]
    public async Task A_Provider_save_between_the_load_and_the_save_makes_the_approval_lose_and_stores_nothing()
    {
        var (seed, estimate, token) = await LinkedDraftAsync();
        await using var approval = await PrepareApprovalAsync(token);
        await ChangeTaxAsync(seed.Provider.Id, TaxSettings.Create("Sales tax", 9m));

        Assert.Equal(EstimateSaveResult.ChangedElsewhere, await approval.SaveAsync());

        Assert.Empty(approval.TrackedEntries);
        Assert.Equal((EstimateStatus.Draft, 0), ((await ReadAsync(seed.Provider.Id, estimate.Id))!.Status, (await EventsAsync(estimate.Id)).Count));
        Assert.Equal((0, 0), ((await LoadProviderAsync(seed.Provider.Id)).LastInvoiceNumber, await CountInvoicesAsync(seed.Provider.Id)));
    }

    [Fact]
    public async Task A_second_Invoice_for_the_Job_saved_meanwhile_makes_the_approval_lose_without_an_error_and_stores_nothing()
    {
        var (seed, estimate, token) = await LinkedDraftAsync();
        await using var approval = await PrepareApprovalAsync(token);
        await using (var dbContext = await CreateContextAsync(currentProviderId: null))
        {
            await dbContext.Database.ExecuteSqlAsync($"""
                INSERT INTO Invoices (Id, ProviderId, JobId, Number, Status, CreatedOn, CustomerName, Subtotal, Total, Version)
                VALUES ({Guid.NewGuid()}, {seed.Provider.Id}, {seed.JobId}, 'I-0900', 'Pending', '2026-12-06', 'Test Customer', 90, 90, 0)
                """);
        }

        Assert.Equal(EstimateSaveResult.ChangedElsewhere, await approval.SaveAsync());

        Assert.Equal((EstimateStatus.Draft, 0), ((await ReadAsync(seed.Provider.Id, estimate.Id))!.Status, (await EventsAsync(estimate.Id)).Count));
        Assert.Equal((0, 1), ((await LoadProviderAsync(seed.Provider.Id)).LastInvoiceNumber, await CountInvoicesAsync(seed.Provider.Id)));
    }

    [Fact]
    public async Task A_repeated_Invoice_number_makes_the_approval_lose_without_an_error_and_stores_nothing()
    {
        var (seed, _, firstToken) = await LinkedDraftAsync();
        await using (var first = await PrepareApprovalAsync(firstToken))
        {
            Assert.Equal(EstimateSaveResult.Saved, await first.SaveAsync());
        }

        var secondJobId = await SaveJobAsync(seed.Provider.Id, seed.CustomerId);
        var (_, second) = await CreateAsync(seed.Provider.Id, secondJobId, Valve);
        var (_, secondToken, _) = await GenerateAsync(seed.Provider.Id, second.Id, DateTimeOffset.UtcNow);
        await using (var reset = await CreateContextAsync(currentProviderId: null))
        {
            // Only the unique number index is left to refuse the second I-0001.
            await reset.Database.ExecuteSqlAsync($"UPDATE Providers SET LastInvoiceNumber = 0 WHERE Id = {seed.Provider.Id}");
        }

        await using var repeated = await PrepareApprovalAsync(secondToken);

        Assert.Equal(EstimateSaveResult.ChangedElsewhere, await repeated.SaveAsync());

        Assert.Empty(repeated.TrackedEntries);
        Assert.Equal((EstimateStatus.Draft, 0), ((await ReadAsync(seed.Provider.Id, second.Id))!.Status, (await EventsAsync(second.Id)).Count));
        Assert.Equal((0, 1), ((await LoadProviderAsync(seed.Provider.Id)).LastInvoiceNumber, await CountInvoicesAsync(seed.Provider.Id)));
    }

    [Fact]
    public async Task An_approval_whose_Job_is_deleted_between_the_load_and_the_save_loses_without_an_error_and_stores_no_Invoice()
    {
        var (seed, estimate, token) = await LinkedDraftAsync();
        await using var approval = await PrepareApprovalAsync(token);
        await using (var provider = await CreateContextAsync(seed.Provider.Id))
        {
            await provider.Estimates.Where(row => row.Id == estimate.Id).ExecuteDeleteAsync();
            await provider.Jobs.Where(row => row.Id == seed.JobId).ExecuteDeleteAsync();
        }

        Assert.Equal(EstimateSaveResult.ChangedElsewhere, await approval.SaveAsync());

        Assert.Empty(approval.TrackedEntries);
        Assert.Empty(await EventsAsync(estimate.Id));
        Assert.Equal((0, 0), ((await LoadProviderAsync(seed.Provider.Id)).LastInvoiceNumber, await CountInvoicesAsync(seed.Provider.Id)));
    }

    [Fact]
    public async Task A_Job_with_a_Draft_Estimate_and_a_Pending_Invoice_can_be_deleted_and_is_removed_with_both_and_their_Line_items()
    {
        var (seed, estimate, token) = await LinkedDraftAsync();
        await using (var approval = await PrepareApprovalAsync(token))
        {
            Assert.Equal(EstimateSaveResult.Saved, await approval.SaveAsync());
        }

        await ChangeJobAsync(seed.Provider.Id, seed.JobId, job => job.Cancel(new DateOnly(2026, 12, 6)));
        await ChangeJobAsync(seed.Provider.Id, seed.JobId, job => job.MoveToActive());
        var read = (await ReadJobAsync(seed.Provider.Id, seed.JobId))!;
        Assert.Equal((EstimateStatus.Draft, InvoiceStatus.Pending, true, true), (read.Estimate!.Status, read.Invoice!.Status, read.CanBeDeleted, read.HasDraftDocuments));

        await using (var dbContext = await CreateContextAsync(seed.Provider.Id))
        {
            var repository = new JobRepository(dbContext);
            var stored = (await repository.FindAsync(seed.JobId, CancellationToken.None))!;
            Assert.NotNull(stored.Invoice);
            stored.GuardDelete();
            repository.Remove(stored);
            Assert.True(await repository.SaveChangesAsync(CancellationToken.None));
        }

        Assert.Null(await ReadJobAsync(seed.Provider.Id, seed.JobId));
        Assert.Equal((0, 0, 0), (await CountEstimatesAsync(seed.Provider.Id), await CountInvoicesAsync(seed.Provider.Id), await CountInvoiceLineItemsAsync(read.Invoice.Id)));
        Assert.Empty(await EventsAsync(estimate.Id));
    }

    [Fact]
    public async Task A_Job_whose_only_document_is_a_Pending_Invoice_can_be_deleted_and_warns_that_it_goes_too()
    {
        var (seed, estimate, token) = await LinkedDraftAsync();
        await using (var approval = await PrepareApprovalAsync(token))
        {
            Assert.Equal(EstimateSaveResult.Saved, await approval.SaveAsync());
        }

        await ChangeJobAsync(seed.Provider.Id, seed.JobId, job => job.Cancel(new DateOnly(2026, 12, 6)));
        await ChangeJobAsync(seed.Provider.Id, seed.JobId, job => job.MoveToActive());
        await using (var dbContext = await CreateContextAsync(seed.Provider.Id))
        {
            // The Draft again is deleted on its own (Story 4.1), so only the Invoice is left.
            await dbContext.Estimates.Where(row => row.Id == estimate.Id).ExecuteDeleteAsync();
        }

        var read = (await ReadJobAsync(seed.Provider.Id, seed.JobId))!;

        Assert.Null(read.Estimate);
        Assert.Equal((InvoiceStatus.Pending, true, true), (read.Invoice!.Status, read.CanBeDeleted, read.HasDraftDocuments));
    }

    // Finds the Estimate by its token with nobody signed in, loads the Invoice source, approves and adds the event and the
    // Invoice, as the handler does, without saving.
    private static async Task<Prepared> PrepareApprovalAsync(string token)
    {
        var dbContext = await CreateContextAsync(currentProviderId: null);
        var repository = new PublicEstimateRepository(dbContext);
        var target = (await repository.FindByTokenAsync(token, CancellationToken.None))!;
        var source = (await repository.FindInvoiceSourceAsync(target.Estimate, CancellationToken.None))!;
        repository.AddEvent(target.Estimate.Approve(ApprovedAt, target.TimeZoneId));
        repository.AddInvoice(Invoice.CreateFromEstimate(source.Provider, source.Job, target.Estimate, ApprovedAt));
        return new Prepared(dbContext, repository.SaveChangesAsync);
    }

    private static async Task<Application.Invoices.InvoiceDetails?> ReadInvoiceAsync(Guid providerId, Guid invoiceId)
    {
        await using var dbContext = await CreateContextAsync(providerId);
        return await new InvoiceReader(dbContext, new FakeFileStorage(), LinkBuilder, TimeProvider.System).GetAsync(invoiceId, CancellationToken.None);
    }

    private static async Task<int> CountInvoicesAsync(Guid providerId)
    {
        await using var dbContext = await CreateContextAsync(currentProviderId: null);
        return await dbContext.Database
            .SqlQuery<int>($"SELECT COUNT(*) AS [Value] FROM Invoices WHERE ProviderId = {providerId}")
            .SingleAsync();
    }

    private static async Task<int> CountInvoiceLineItemsAsync(Guid invoiceId)
    {
        await using var dbContext = await CreateContextAsync(currentProviderId: null);
        return await dbContext.Database
            .SqlQuery<int>($"SELECT COUNT(*) AS [Value] FROM InvoiceLineItems WHERE InvoiceId = {invoiceId}")
            .SingleAsync();
    }
}