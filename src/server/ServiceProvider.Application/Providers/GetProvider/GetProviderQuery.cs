namespace ServiceProvider.Application.Providers.GetProvider;

/// <param name="ProviderId">The Provider to read; only the signed-in Provider's own id finds anything.</param>
public sealed record GetProviderQuery(Guid ProviderId);