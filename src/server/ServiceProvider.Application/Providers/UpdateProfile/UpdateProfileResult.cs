using ServiceProvider.Application.Providers.GetProvider;

namespace ServiceProvider.Application.Providers.UpdateProfile;

/// <summary>Outcome of a profile edit: the saved profile, field errors, not found (a missing or another Provider's id), or changed elsewhere (the version is out of date). Expected outcomes, not exceptions; the API maps each one to a response.</summary>
public sealed class UpdateProfileResult
{
    private UpdateProfileResult(ProfileChangeStatus status, ProviderProfile? profile, IReadOnlyList<ProfileError> errors)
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

    public static UpdateProfileResult Saved(ProviderProfile profile) => new(ProfileChangeStatus.Saved, profile, []);

    public static UpdateProfileResult Invalid(IReadOnlyList<ProfileError> errors) => new(ProfileChangeStatus.Invalid, null, errors);

    public static UpdateProfileResult NotFound() => new(ProfileChangeStatus.NotFound, null, []);

    public static UpdateProfileResult ChangedElsewhere() => new(ProfileChangeStatus.ChangedElsewhere, null, []);
}