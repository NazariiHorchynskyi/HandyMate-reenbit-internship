using ServiceProvider.Application.Providers.GetProvider;

namespace ServiceProvider.Application.Providers.RemoveLogo;

/// <summary>Outcome of a logo removal: the profile, not found (a missing or another Provider's id), or changed elsewhere (the profile was saved by someone else in between). Expected outcomes, not exceptions; the API maps each one to a response.</summary>
public sealed class RemoveLogoResult
{
    private RemoveLogoResult(ProfileChangeStatus status, ProviderProfile? profile)
    {
        Status = status;
        Profile = profile;
    }

    public ProfileChangeStatus Status { get; }

    /// <summary>The profile without a logo; set only when <see cref="Status"/> is <see cref="ProfileChangeStatus.Saved"/>.</summary>
    public ProviderProfile? Profile { get; }

    public static RemoveLogoResult Saved(ProviderProfile profile) => new(ProfileChangeStatus.Saved, profile);

    public static RemoveLogoResult NotFound() => new(ProfileChangeStatus.NotFound, null);

    public static RemoveLogoResult ChangedElsewhere() => new(ProfileChangeStatus.ChangedElsewhere, null);
}