using Microsoft.EntityFrameworkCore;

using ServiceProvider.Application.Estimates;
using ServiceProvider.Application.Invoices;
using ServiceProvider.Domain.Invoices;
using ServiceProvider.Infrastructure.Persistence;

using static ServiceProvider.Infrastructure.Tests.Persistence.DirectInvoiceTestData;

namespace ServiceProvider.Infrastructure.Tests.Persistence;

/// <summary>
/// <see cref="InvoiceRepository"/> on the test SQL Server container (Story 5.2, Design Note 5.2-T1, sections 2 and 5): the Invoice
/// made directly in a Job and the Provider's new number are saved together; a duplicate for a Job, a lost Provider version, a
/// repeated number and a deleted Job are refused and store nothing; an Estimate and an Invoice made at the same moment cannot both
/// win. Every test seeds rows of its own, so tests share the database.
/// </summary>
public sealed class InvoiceRepositoryTests
{
    [Fact]
    public async Task An_Invoice_is_saved_with_its_items_and_the_Provider_number_and_read_back_with_everything()
    {
        var seed = await SeedAsync();
        var versionBefore = (await LoadProviderAsync(seed.ProviderId)).Version;

        var (result, invoice) = await CreateAsync(seed.ProviderId, seed.JobId, Valve, Labor);

        Assert.Equal(InvoiceSaveResult.Saved, result);
        var read = (await ReadInvoiceAsync(seed.ProviderId, invoice.Id))!;
        Assert.Equal((invoice.Id, seed.JobId, "I-0001", InvoiceStatus.Pending, 0), (read.Id, read.JobId, read.Number, read.Status, read.Version));
        Assert.Equal(
            ("Test Customer", "5552345678", "12 Main St", 170.50m, "Sales tax", 8.875m, 7.99m, 178.49m),
            (read.CustomerName, read.CustomerPhone, read.Address, read.Subtotal, read.TaxName, read.TaxRate, read.Tax, read.Total));
        Assert.Equal(
            [("Valve", 45.00m, true, 2), ("Labor", 80.50m, false, 1)],
            read.Items.Select(item => (item.Name, item.UnitPrice, item.Taxable, item.Quantity)));
        var provider = await LoadProviderAsync(seed.ProviderId);
        Assert.Equal((1, 0, versionBefore + 1), (provider.LastInvoiceNumber, provider.LastEstimateNumber, provider.Version));
        Assert.Equal(0, (await LoadJobAsync(seed.ProviderId, seed.JobId)).Version);
        var job = (await ReadJobAsync(seed.ProviderId, seed.JobId))!;
        Assert.Equal(("I-0001", 178.49m), (job.Invoice!.Number, job.Invoice.Total));
        Assert.Null(job.Estimate);
    }

    [Fact]
    public async Task The_next_Invoice_of_the_Provider_gets_the_next_number()
    {
        var seed = await SeedAsync();
        var secondJobId = await SaveJobAsync(seed.ProviderId, seed.CustomerId);
        await CreateAsync(seed.ProviderId, seed.JobId);

        var (result, second) = await CreateAsync(seed.ProviderId, secondJobId);

        Assert.Equal(InvoiceSaveResult.Saved, result);
        Assert.Equal("I-0002", second.Number);
        Assert.Equal(2, (await LoadProviderAsync(seed.ProviderId)).LastInvoiceNumber);
    }

    [Fact]
    public async Task Two_Invoices_for_different_Jobs_made_from_the_same_Provider_read_lose_the_second_and_use_no_number()
    {
        var seed = await SeedAsync();
        var secondJobId = await SaveJobAsync(seed.ProviderId, seed.CustomerId);
        var versionBefore = (await LoadProviderAsync(seed.ProviderId)).Version;
        await using var first = await PrepareAsync(seed.ProviderId, seed.JobId);
        await using var second = await PrepareAsync(seed.ProviderId, secondJobId);

        Assert.Equal(InvoiceSaveResult.Saved, await first.SaveAsync());
        Assert.Equal(InvoiceSaveResult.ChangedElsewhere, await second.SaveAsync());

        Assert.Equal(1, await CountInvoicesAsync(seed.ProviderId));
        var provider = await LoadProviderAsync(seed.ProviderId);
        Assert.Equal((1, versionBefore + 1), (provider.LastInvoiceNumber, provider.Version));
        Assert.Empty(second.TrackedEntries);

        // The repeat reads the Provider as it is now and takes the next number.
        var (repeat, invoice) = await CreateAsync(seed.ProviderId, secondJobId);
        Assert.Equal(InvoiceSaveResult.Saved, repeat);
        Assert.Equal("I-0002", invoice.Number);
    }

    [Fact]
    public async Task A_second_Invoice_for_the_same_Job_from_stale_reads_is_already_exists_and_saves_only_the_first()
    {
        var seed = await SeedAsync();
        await using var first = await PrepareAsync(seed.ProviderId, seed.JobId);
        await using var second = await PrepareAsync(seed.ProviderId, seed.JobId);

        Assert.Equal(InvoiceSaveResult.Saved, await first.SaveAsync());
        var result = await second.SaveAsync();

        // Even with a stale Provider version, the Invoice's INSERT runs before the Provider's UPDATE, so the unique index on the Job
        // refuses it first (checked: it is AlreadyExists, not ChangedElsewhere).
        Assert.Equal(InvoiceSaveResult.AlreadyExists, result);
        Assert.Equal(1, await CountInvoicesAsync(seed.ProviderId));
        Assert.Equal(1, (await LoadProviderAsync(seed.ProviderId)).LastInvoiceNumber);
    }

    // The unique index on the Job is the guard of a double tap whose Provider read is fresh: only the Job was read before the
    // first save, so the version still matches and the index alone refuses the second Invoice.
    [Fact]
    public async Task A_second_Invoice_for_a_Job_read_before_the_first_one_is_already_exists_and_does_not_use_a_number()
    {
        var seed = await SeedAsync();
        var versionBefore = (await LoadProviderAsync(seed.ProviderId)).Version;
        await using var stale = await CreateContextAsync(seed.ProviderId);
        var job = (await new JobRepository(stale).FindAsync(seed.JobId, CancellationToken.None))!;
        await CreateAsync(seed.ProviderId, seed.JobId);
        var repository = new InvoiceRepository(stale);
        var provider = (await new ProviderRepository(stale).FindAsync(seed.ProviderId, CancellationToken.None))!;
        var customer = (await repository.FindCustomerAsync(job.CustomerId, CancellationToken.None))!;
        repository.Add(Invoice.Create(provider, job, customer, DateTimeOffset.UtcNow, [Labor]));

        var result = await repository.SaveChangesAsync(CancellationToken.None);

        Assert.Equal(InvoiceSaveResult.AlreadyExists, result);
        Assert.Equal(1, await CountInvoicesAsync(seed.ProviderId));
        var stored = await LoadProviderAsync(seed.ProviderId);
        Assert.Equal((1, versionBefore + 1), (stored.LastInvoiceNumber, stored.Version));
        Assert.Empty(stale.ChangeTracker.Entries());
    }

    // The Provider's version is not the only guard of a number: the unique index on the Provider and the number is the last one.
    // Here the counter is put back, so the version still matches and only the index refuses the repeated number.
    [Fact]
    public async Task A_repeated_Provider_number_is_changed_elsewhere_and_saves_nothing()
    {
        var seed = await SeedAsync();
        var secondJobId = await SaveJobAsync(seed.ProviderId, seed.CustomerId);
        await CreateAsync(seed.ProviderId, seed.JobId);
        await using (var reset = await CreateContextAsync(currentProviderId: null))
        {
            await reset.Database.ExecuteSqlAsync($"UPDATE Providers SET LastInvoiceNumber = 0 WHERE Id = {seed.ProviderId}");
        }

        await using var repeated = await PrepareAsync(seed.ProviderId, secondJobId);
        var result = await repeated.SaveAsync();

        Assert.Equal(InvoiceSaveResult.ChangedElsewhere, result);
        Assert.Equal(1, await CountInvoicesAsync(seed.ProviderId));
        Assert.Equal(0, (await LoadProviderAsync(seed.ProviderId)).LastInvoiceNumber);
        Assert.Empty(repeated.TrackedEntries);
    }

    [Fact]
    public async Task A_Job_deleted_after_it_was_read_is_changed_elsewhere_and_saves_nothing()
    {
        var seed = await SeedAsync();
        var versionBefore = (await LoadProviderAsync(seed.ProviderId)).Version;
        await using var prepared = await PrepareAsync(seed.ProviderId, seed.JobId);
        await using (var plain = await CreateContextAsync(currentProviderId: null))
        {
            await plain.Database.ExecuteSqlAsync($"DELETE FROM Visits WHERE JobId = {seed.JobId}");
            await plain.Database.ExecuteSqlAsync($"DELETE FROM Jobs WHERE Id = {seed.JobId}");
        }

        var result = await prepared.SaveAsync();

        Assert.Equal(InvoiceSaveResult.ChangedElsewhere, result);
        Assert.Equal(0, await CountInvoicesAsync(seed.ProviderId));
        var provider = await LoadProviderAsync(seed.ProviderId);
        Assert.Equal((0, versionBefore), (provider.LastInvoiceNumber, provider.Version));
        Assert.Empty(prepared.TrackedEntries);
    }

    // The race of the story: an Estimate made on another device between this request's reads and its save. Both take a number
    // from the same Provider row, so the Invoice loses on the Provider's version, and the Job read again has the Estimate.
    [Fact]
    public async Task An_Estimate_made_between_the_reads_and_the_save_makes_the_Invoice_lose_and_stores_nothing()
    {
        var seed = await SeedAsync();
        await using var invoice = await PrepareAsync(seed.ProviderId, seed.JobId);

        Assert.Equal(EstimateSaveResult.Saved, await CreateEstimateAsync(seed.ProviderId, seed.JobId));
        var result = await invoice.SaveAsync();

        Assert.Equal(InvoiceSaveResult.ChangedElsewhere, result);
        Assert.Equal(0, await CountInvoicesAsync(seed.ProviderId));
        var provider = await LoadProviderAsync(seed.ProviderId);
        Assert.Equal((0, 1), (provider.LastInvoiceNumber, provider.LastEstimateNumber));
        var job = (await ReadJobAsync(seed.ProviderId, seed.JobId))!;
        Assert.NotNull(job.Estimate);
        Assert.Null(job.Invoice);
    }

    [Fact]
    public async Task An_Invoice_made_between_the_reads_and_the_save_of_an_Estimate_makes_the_Estimate_lose()
    {
        var seed = await SeedAsync();
        await using var estimateContext = await CreateContextAsync(seed.ProviderId);
        var estimateRepository = new EstimateRepository(estimateContext);
        var provider = (await new ProviderRepository(estimateContext).FindAsync(seed.ProviderId, CancellationToken.None))!;
        var job = (await new JobRepository(estimateContext).FindAsync(seed.JobId, CancellationToken.None))!;
        var customer = (await estimateRepository.FindCustomerAsync(job.CustomerId, CancellationToken.None))!;
        estimateRepository.Add(Domain.Estimates.Estimate.Create(provider, job, customer, DateTimeOffset.UtcNow, [Labor]));

        Assert.Equal(InvoiceSaveResult.Saved, (await CreateAsync(seed.ProviderId, seed.JobId)).Result);
        var result = await estimateRepository.SaveChangesAsync(CancellationToken.None);

        Assert.Equal(EstimateSaveResult.ChangedElsewhere, result);
        var read = (await ReadJobAsync(seed.ProviderId, seed.JobId))!;
        Assert.Null(read.Estimate);
        Assert.NotNull(read.Invoice);
    }

    [Fact]
    public async Task FindCustomerAsync_returns_the_tracked_Customer_and_nothing_for_another_Provider()
    {
        var seed = await SeedAsync();
        var other = await SeedAsync();

        await using (var dbContext = await CreateContextAsync(seed.ProviderId))
        {
            var found = await new InvoiceRepository(dbContext).FindCustomerAsync(seed.CustomerId, CancellationToken.None);

            Assert.Equal("Test Customer", found!.Name);
            Assert.Contains(found, dbContext.ChangeTracker.Entries<Domain.Customers.Customer>().Select(entry => entry.Entity));
        }

        await using var otherContext = await CreateContextAsync(other.ProviderId);
        Assert.Null(await new InvoiceRepository(otherContext).FindCustomerAsync(seed.CustomerId, CancellationToken.None));
    }

    [Fact]
    public async Task Another_Providers_Invoice_is_invisible()
    {
        var seed = await SeedAsync();
        var other = await SeedAsync();
        var (_, invoice) = await CreateAsync(seed.ProviderId, seed.JobId);

        Assert.Null(await ReadInvoiceAsync(other.ProviderId, invoice.Id));
        Assert.Null(await ReadJobAsync(other.ProviderId, seed.JobId));
    }

    [Fact]
    public async Task A_Job_whose_only_document_is_a_direct_Pending_Invoice_can_be_deleted_and_goes_with_its_items()
    {
        var seed = await SeedAsync();
        var (_, invoice) = await CreateAsync(seed.ProviderId, seed.JobId, Valve, Labor);
        var read = (await ReadJobAsync(seed.ProviderId, seed.JobId))!;
        Assert.Equal((InvoiceStatus.Pending, true, true), (read.Invoice!.Status, read.CanBeDeleted, read.HasDraftDocuments));
        Assert.Equal(2, await CountInvoiceLineItemsAsync(invoice.Id));

        await using (var dbContext = await CreateContextAsync(seed.ProviderId))
        {
            var repository = new JobRepository(dbContext);
            var stored = (await repository.FindAsync(seed.JobId, CancellationToken.None))!;
            Assert.NotNull(stored.Invoice);
            stored.GuardDelete();
            repository.Remove(stored);
            Assert.True(await repository.SaveChangesAsync(CancellationToken.None));
        }

        Assert.Null(await ReadJobAsync(seed.ProviderId, seed.JobId));
        Assert.Equal((0, 0), (await CountInvoicesAsync(seed.ProviderId), await CountInvoiceLineItemsAsync(invoice.Id)));
        // The number is not used again.
        var secondJobId = await SaveJobAsync(seed.ProviderId, seed.CustomerId);
        var (_, next) = await CreateAsync(seed.ProviderId, secondJobId);
        Assert.Equal("I-0002", next.Number);
    }
}