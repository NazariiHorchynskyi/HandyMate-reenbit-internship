namespace ServiceProvider.Application.Persistence;

/// <summary>Runs several database writes as one transaction (implemented with EF Core in Infrastructure).</summary>
public interface IUnitOfWork
{
    /// <summary>
    /// Runs <paramref name="work"/> in one transaction. It is committed when <paramref name="work"/> returns,
    /// also when the result is a failure (writes such as revoking a token family must be kept), and rolled back
    /// when it throws.
    /// </summary>
    Task<T> ExecuteInTransactionAsync<T>(Func<CancellationToken, Task<T>> work, CancellationToken cancellationToken);
}