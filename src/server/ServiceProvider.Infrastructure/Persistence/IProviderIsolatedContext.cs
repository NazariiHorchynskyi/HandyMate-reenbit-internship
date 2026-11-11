namespace ServiceProvider.Infrastructure.Persistence;

/// <summary>
/// A <c>DbContext</c> isolated by Provider: <see cref="ProviderIsolation"/> builds its query filters and
/// <see cref="ProviderIsolationSaveChangesInterceptor"/> guards its saves from this value.
/// Implemented by <see cref="AppDbContext"/> (and a test-only context).
/// </summary>
internal interface IProviderIsolatedContext
{
    /// <summary>The signed-in Provider, or null when nobody is signed in (then the context fails closed).</summary>
    Guid? CurrentProviderId { get; }
}