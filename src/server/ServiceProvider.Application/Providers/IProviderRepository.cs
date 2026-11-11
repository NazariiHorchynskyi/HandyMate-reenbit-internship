using ServiceProvider.Domain.Providers;

namespace ServiceProvider.Application.Providers;

/// <summary>Port: loads a Provider to change it and saves the change. Implemented in Infrastructure.</summary>
public interface IProviderRepository
{
    /// <summary>
    /// The Provider with its phones, tracked for a change, or null when it does not exist or is not the current
    /// Provider (<see cref="ICurrentProvider"/>): the two cases cannot be told apart.
    /// </summary>
    Task<Provider?> FindAsync(Guid providerId, CancellationToken cancellationToken);

    /// <summary>
    /// Saves the changes to the loaded Provider, checking that its <see cref="Provider.Version"/> in the database is
    /// still the one that was loaded.
    /// </summary>
    /// <returns>
    /// True when saved; false when another save changed the Provider after it was loaded. Then nothing is saved, the
    /// loaded Provider is forgotten, and the next <see cref="FindAsync"/> reads the latest data.
    /// </returns>
    Task<bool> SaveChangesAsync(CancellationToken cancellationToken);
}