using ServiceProvider.Infrastructure.Persistence;

using static ServiceProvider.Infrastructure.Tests.Persistence.DirectInvoiceTestData;

namespace ServiceProvider.Infrastructure.Tests.Persistence;

/// <summary>
/// <see cref="JobInvoiceReader"/> on the test SQL Server container (Story 5.2, Design Note 5.2-T1): it sees the Invoice of a Job
/// through the isolation filter, so another Provider's Invoice is never seen.
/// </summary>
public sealed class JobInvoiceReaderTests
{
    [Fact]
    public async Task A_Job_without_an_Invoice_has_none_and_a_Job_with_one_has_it()
    {
        var seed = await SeedAsync();
        var secondJobId = await SaveJobAsync(seed.ProviderId, seed.CustomerId);

        Assert.False(await HasInvoiceAsync(seed.ProviderId, seed.JobId));

        await CreateAsync(seed.ProviderId, seed.JobId);

        Assert.True(await HasInvoiceAsync(seed.ProviderId, seed.JobId));
        Assert.False(await HasInvoiceAsync(seed.ProviderId, secondJobId));
    }

    [Fact]
    public async Task A_Job_that_does_not_exist_has_no_Invoice()
    {
        var seed = await SeedAsync();

        Assert.False(await HasInvoiceAsync(seed.ProviderId, Guid.NewGuid()));
    }

    [Fact]
    public async Task Another_Providers_Invoice_is_not_seen_and_nobody_signed_in_sees_none()
    {
        var seed = await SeedAsync();
        var other = await SeedAsync();
        await CreateAsync(seed.ProviderId, seed.JobId);

        Assert.False(await HasInvoiceAsync(other.ProviderId, seed.JobId));
        Assert.False(await HasInvoiceAsync(null, seed.JobId));
    }

    private static async Task<bool> HasInvoiceAsync(Guid? providerId, Guid jobId)
    {
        await using var dbContext = await CreateContextAsync(providerId);
        return await new JobInvoiceReader(dbContext).HasInvoiceAsync(jobId, CancellationToken.None);
    }
}