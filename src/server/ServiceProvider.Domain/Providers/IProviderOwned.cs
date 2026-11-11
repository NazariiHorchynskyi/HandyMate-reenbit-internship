namespace ServiceProvider.Domain.Providers;

/// <summary>
/// An entity that belongs to one <see cref="Provider"/> (customers, jobs, documents from Epic 2 on).
/// Persistence limits reads of every such entity to the signed-in Provider and refuses writes to another Provider's
/// rows.
/// </summary>
/// <remarks>
/// <para>
/// <c>ExecuteUpdate</c> must never set <c>ProviderId</c>: the query filter limits which rows it touches, not the
/// values it writes, and the save guard does not see it.
/// </para>
/// </remarks>
public interface IProviderOwned
{
    /// <summary>The Provider the row belongs to.</summary>
    Guid ProviderId { get; }
}