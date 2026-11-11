using ServiceProvider.Application.Persistence;

namespace ServiceProvider.Infrastructure.Persistence;

/// <summary>
/// A transaction on the request's <see cref="AppDbContext"/>: SaveChanges and ExecuteUpdate calls made through the
/// same context inside the work join it.
/// </summary>
public sealed class UnitOfWork(AppDbContext dbContext) : IUnitOfWork
{
    public async Task<T> ExecuteInTransactionAsync<T>(
        Func<CancellationToken, Task<T>> work,
        CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(work);

        // Disposing without CommitAsync (an exception in work) rolls everything back.
        await using var transaction = await dbContext.Database.BeginTransactionAsync(cancellationToken);

        var result = await work(cancellationToken);

        // Committed whatever the result is: a failed refresh may still have revoked a token family.
        await transaction.CommitAsync(cancellationToken);
        return result;
    }
}