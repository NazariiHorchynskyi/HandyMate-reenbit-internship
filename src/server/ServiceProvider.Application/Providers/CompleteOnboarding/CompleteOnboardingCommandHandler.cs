using ServiceProvider.Application.Providers.GetProvider;

namespace ServiceProvider.Application.Providers.CompleteOnboarding;

/// <summary>
/// Saves the onboarding step after sign-up (Story 1.5, P-02): the business name and the main phone. No version check,
/// so a double tap or a retry is accepted and saves the same name and phone; each save raises the version. Only when
/// <see cref="MaxSaveAttempts"/> saves in a row collide with other saves is it changed elsewhere
/// (Design Note 1.5-T1, decision D).
/// </summary>
public sealed class CompleteOnboardingCommandHandler(IProviderRepository repository, IFileStorage fileStorage)
{
    /// <summary>
    /// How many times a save is tried when another save of the same Provider got in between (e.g. a double tap that
    /// sent two requests at once). Each try reloads the latest data, so onboarding still overwrites it.
    /// </summary>
    public const int MaxSaveAttempts = 3;

    public async Task<CompleteOnboardingResult> HandleAsync(
        CompleteOnboardingCommand command,
        CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(command);

        // Before loading: the answer to bad input does not depend on whether the id exists.
        var errors = CompanyProfileValidator.ValidateOnboarding(command.BusinessName, command.Phone);
        if (errors.Count > 0)
        {
            return CompleteOnboardingResult.Invalid(errors);
        }

        for (var attempt = 1; attempt <= MaxSaveAttempts; attempt++)
        {
            var provider = await repository.FindAsync(command.ProviderId, cancellationToken);
            if (provider is null)
            {
                return CompleteOnboardingResult.NotFound();
            }

            provider.CompleteOnboarding(command.BusinessName!, command.Phone!);

            if (await repository.SaveChangesAsync(cancellationToken))
            {
                return CompleteOnboardingResult.Saved(await ProviderProfile.FromAsync(provider, fileStorage, cancellationToken));
            }
        }

        return CompleteOnboardingResult.ChangedElsewhere();
    }
}