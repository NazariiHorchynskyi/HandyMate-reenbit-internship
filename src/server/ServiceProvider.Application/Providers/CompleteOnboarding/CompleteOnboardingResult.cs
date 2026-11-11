using ServiceProvider.Application.Providers.GetProvider;

namespace ServiceProvider.Application.Providers.CompleteOnboarding;

/// <summary>Outcome of onboarding: the saved profile, field errors, or not found (a missing or another Provider's id). Expected outcomes, not exceptions; the API maps each one to a response.</summary>
public sealed class CompleteOnboardingResult
{
    private CompleteOnboardingResult(ProfileChangeStatus status, ProviderProfile? profile, IReadOnlyList<ProfileError> errors)
    {
        Status = status;
        Profile = profile;
        Errors = errors;
    }

    public ProfileChangeStatus Status { get; }

    /// <summary>The saved profile; set only when <see cref="Status"/> is <see cref="ProfileChangeStatus.Saved"/>.</summary>
    public ProviderProfile? Profile { get; }

    /// <summary>Every field error; set only when <see cref="Status"/> is <see cref="ProfileChangeStatus.Invalid"/>.</summary>
    public IReadOnlyList<ProfileError> Errors { get; }

    public static CompleteOnboardingResult Saved(ProviderProfile profile) => new(ProfileChangeStatus.Saved, profile, []);

    public static CompleteOnboardingResult Invalid(IReadOnlyList<ProfileError> errors) => new(ProfileChangeStatus.Invalid, null, errors);

    public static CompleteOnboardingResult NotFound() => new(ProfileChangeStatus.NotFound, null, []);

    public static CompleteOnboardingResult ChangedElsewhere() => new(ProfileChangeStatus.ChangedElsewhere, null, []);
}