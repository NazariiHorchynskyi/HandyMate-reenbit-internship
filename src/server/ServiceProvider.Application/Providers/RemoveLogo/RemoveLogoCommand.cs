namespace ServiceProvider.Application.Providers.RemoveLogo;

/// <param name="ProviderId">The Provider to change; only the signed-in Provider's own id finds anything.</param>
public sealed record RemoveLogoCommand(Guid ProviderId);