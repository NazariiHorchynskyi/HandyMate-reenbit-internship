using ServiceProvider.Application.Estimates;
using ServiceProvider.Application.Invoices;
using ServiceProvider.Domain.Estimates;
using ServiceProvider.Domain.Invoices;
using ServiceProvider.Infrastructure.Persistence;
using ServiceProvider.Tests.Shared;

using static ServiceProvider.Infrastructure.Tests.Persistence.DirectInvoiceTestData;

namespace ServiceProvider.Infrastructure.Tests.Persistence;

/// <summary>
/// <see cref="JobRepository.GuardVersion"/> on the test SQL Server container (Story 5.2, Design Note 5.2-T1, decision H): the save
/// of an Invoice or an Estimate also checks the Job's Version without raising it, so a Job changed on another device after it was
/// read refuses the save, nothing is stored and no number is used; an unchanged Job keeps its Version.
/// </summary>
public sealed class JobVersionGuardTests
{
    public static TheoryData<string> Changes => new() { "cancel", "complete", "edit" };

    [Theory]
    [MemberData(nameof(Changes))]
    public async Task A_Job_changed_after_it_was_read_refuses_the_save_of_an_Invoice_and_nothing_is_stored_and_no_number_is_used(string change)
    {
        var seed = await SeedAsync();
        var versionBefore = (await LoadProviderAsync(seed.ProviderId)).Version;
        await using var prepared = await PrepareGuardedInvoiceAsync(seed.ProviderId, seed.JobId);

        await ChangeJobAsync(seed.ProviderId, seed.JobId, change);
        var result = await prepared.SaveAsync();

        Assert.Equal(InvoiceSaveResult.ChangedElsewhere, result);
        Assert.Equal(0, await CountInvoicesAsync(seed.ProviderId));
        var provider = await LoadProviderAsync(seed.ProviderId);
        Assert.Equal((0, versionBefore), (provider.LastInvoiceNumber, provider.Version));
        Assert.Empty(prepared.TrackedEntries);
        Assert.Null((await ReadJobAsync(seed.ProviderId, seed.JobId))!.Invoice);
    }

    [Theory]
    [MemberData(nameof(Changes))]
    public async Task A_Job_changed_after_it_was_read_refuses_the_save_of_an_Estimate_and_nothing_is_stored_and_no_number_is_used(string change)
    {
        var seed = await SeedAsync();
        var versionBefore = (await LoadProviderAsync(seed.ProviderId)).Version;
        await using var dbContext = await CreateContextAsync(seed.ProviderId);
        var repository = await PrepareGuardedEstimateAsync(dbContext, seed.ProviderId, seed.JobId);

        await ChangeJobAsync(seed.ProviderId, seed.JobId, change);
        var result = await repository.SaveChangesAsync(CancellationToken.None);

        Assert.Equal(EstimateSaveResult.ChangedElsewhere, result);
        Assert.Null((await ReadJobAsync(seed.ProviderId, seed.JobId))!.Estimate);
        var stored = await LoadProviderAsync(seed.ProviderId);
        Assert.Equal((0, versionBefore), (stored.LastEstimateNumber, stored.Version));
        Assert.Empty(dbContext.ChangeTracker.Entries());
    }

    [Fact]
    public async Task An_unchanged_Job_keeps_its_Version_after_an_Invoice_is_saved_and_the_Invoice_attaches_to_it()
    {
        var seed = await SeedAsync();
        await ChangeJobAsync(seed.ProviderId, seed.JobId, "cancel");
        await ChangeJobAsync(seed.ProviderId, seed.JobId, "reactivate");
        var versionBefore = (await LoadJobAsync(seed.ProviderId, seed.JobId)).Version;

        await using (var prepared = await PrepareGuardedInvoiceAsync(seed.ProviderId, seed.JobId))
        {
            Assert.Equal(InvoiceSaveResult.Saved, await prepared.SaveAsync());
        }

        Assert.Equal(versionBefore, (await LoadJobAsync(seed.ProviderId, seed.JobId)).Version);
        var job = (await ReadJobAsync(seed.ProviderId, seed.JobId))!;
        Assert.Equal("I-0001", job.Invoice!.Number);
    }

    [Fact]
    public async Task An_unchanged_Job_keeps_its_Version_after_an_Estimate_is_saved_and_the_Estimate_attaches_to_it()
    {
        var seed = await SeedAsync();
        var versionBefore = (await LoadJobAsync(seed.ProviderId, seed.JobId)).Version;
        await using (var dbContext = await CreateContextAsync(seed.ProviderId))
        {
            var repository = await PrepareGuardedEstimateAsync(dbContext, seed.ProviderId, seed.JobId);

            Assert.Equal(EstimateSaveResult.Saved, await repository.SaveChangesAsync(CancellationToken.None));
        }

        Assert.Equal(versionBefore, (await LoadJobAsync(seed.ProviderId, seed.JobId)).Version);
        var job = (await ReadJobAsync(seed.ProviderId, seed.JobId))!;
        Assert.Equal("E-0001", job.Estimate!.Number);
    }

    [Fact]
    public async Task Guarding_a_Job_that_this_context_does_not_track_throws_a_clear_error()
    {
        var seed = await SeedAsync();
        var job = await LoadJobAsync(seed.ProviderId, seed.JobId);
        await using var dbContext = await CreateContextAsync(seed.ProviderId);

        var exception = Assert.Throws<InvalidOperationException>(() => new JobRepository(dbContext).GuardVersion(job));

        Assert.Contains("not tracked", exception.Message, StringComparison.Ordinal);
    }

    // Reads the Provider, the Job and the Customer into one context, adds the Invoice and guards the Job's Version, without saving.
    private static async Task<Prepared> PrepareGuardedInvoiceAsync(Guid providerId, Guid jobId)
    {
        var dbContext = await CreateContextAsync(providerId);
        var repository = new InvoiceRepository(dbContext);
        var jobRepository = new JobRepository(dbContext);
        var provider = (await new ProviderRepository(dbContext).FindAsync(providerId, CancellationToken.None))!;
        var job = (await jobRepository.FindAsync(jobId, CancellationToken.None))!;
        var customer = (await new CustomerRepository(dbContext).FindAsync(job.CustomerId, CancellationToken.None))!;
        repository.Add(Invoice.Create(provider, job, customer, DateTimeOffset.UtcNow, [Valve]));
        jobRepository.GuardVersion(job);
        return new Prepared(dbContext, repository);
    }

    private static async Task<EstimateRepository> PrepareGuardedEstimateAsync(AppDbContext dbContext, Guid providerId, Guid jobId)
    {
        var repository = new EstimateRepository(dbContext);
        var jobRepository = new JobRepository(dbContext);
        var provider = (await new ProviderRepository(dbContext).FindAsync(providerId, CancellationToken.None))!;
        var job = (await jobRepository.FindAsync(jobId, CancellationToken.None))!;
        var customer = (await new CustomerRepository(dbContext).FindAsync(job.CustomerId, CancellationToken.None))!;
        repository.Add(Estimate.Create(provider, job, customer, DateTimeOffset.UtcNow, [Labor]));
        jobRepository.GuardVersion(job);
        return repository;
    }

    // Another device's change of the Job, saved with the Job repository.
    private static async Task ChangeJobAsync(Guid providerId, Guid jobId, string change)
    {
        await using var dbContext = await CreateContextAsync(providerId);
        var repository = new JobRepository(dbContext);
        var job = (await repository.FindAsync(jobId, CancellationToken.None))!;
        switch (change)
        {
            case "cancel":
                job.Cancel(new DateOnly(2026, 12, 9), TestDocumentDetails.Any);
                break;
            case "reactivate":
                job.MoveToActive();
                break;
            case "complete":
                job.Complete(new DateOnly(2026, 12, 9));
                break;
            default:
                job.Update("Replace the water heater", job.Address);
                break;
        }

        Assert.True(await repository.SaveChangesAsync(CancellationToken.None));
    }
}