namespace ServiceProvider.Application.Providers.CompleteOnboarding;

/// <param name="ProviderId">The Provider to change; only the signed-in Provider's own id finds anything.</param>
/// <param name="BusinessName">The business or brand name; optional.</param>
/// <param name="Phone">The main phone number as typed; required.</param>
public sealed record CompleteOnboardingCommand(Guid ProviderId, string? BusinessName, string? Phone);