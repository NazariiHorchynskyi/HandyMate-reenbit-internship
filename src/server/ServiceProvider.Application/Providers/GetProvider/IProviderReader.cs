namespace ServiceProvider.Application.Providers.GetProvider;

/// <summary>Port: reads Providers for display. Implemented in Infrastructure.</summary>
public interface IProviderReader
{
    /// <summary>
    /// The Provider's profile with its phones in their saved order, or null when it does not exist or is not the current Provider
    /// (<see cref="ICurrentProvider"/>): the two cases cannot be told apart.
    /// </summary>
    Task<ProviderProfile?> FindAsync(Guid providerId, CancellationToken cancellationToken);
}