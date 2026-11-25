using ServiceProvider.Application.Jobs;
using ServiceProvider.Domain.Jobs;

namespace ServiceProvider.Infrastructure.Persistence;

/// <summary>
/// Adds and reads Jobs with their Visits through <see cref="AppDbContext"/> (Design Note 3.1-T1a/T1b). The isolation
/// query filter limits every read to the current Provider, and the Visits only ever come with their Job; the save
/// interceptor guards the saves.
/// </summary>
/// <remarks>
/// Stub (3.1-T1a): registered so the controller can be created and answer <c>501</c>. 3.1-T1b takes
/// <see cref="AppDbContext"/> in the constructor and implements the methods, with the <c>DbSet</c>, the configuration and
/// the migration.
/// </remarks>
internal sealed class JobRepository : IJobRepository
{
    public void Add(Job job) => throw new NotImplementedException();

    public Task<JobDetails?> GetAsync(Guid jobId, CancellationToken cancellationToken) => throw new NotImplementedException();

    public Task<Job?> FindAsync(Guid jobId, CancellationToken cancellationToken) => throw new NotImplementedException();

    public Task<bool> CustomerExistsAsync(Guid customerId, CancellationToken cancellationToken) => throw new NotImplementedException();

    public Task<bool> SaveChangesAsync(CancellationToken cancellationToken) => throw new NotImplementedException();
}