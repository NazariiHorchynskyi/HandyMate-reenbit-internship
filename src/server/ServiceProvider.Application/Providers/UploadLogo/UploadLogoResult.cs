using ServiceProvider.Application.Providers.GetProvider;

namespace ServiceProvider.Application.Providers.UploadLogo;

/// <summary>Outcome of a logo upload: the saved profile, field errors (field <c>logo</c>), not found (a missing or another Provider's id), or changed elsewhere (the profile was saved by someone else in between). Expected outcomes, not exceptions; the API maps each one to a response.</summary>
public sealed class UploadLogoResult
{
    private UploadLogoResult(ProfileChangeStatus status, ProviderProfile? profile, IReadOnlyList<ProfileError> errors)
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

    public static UploadLogoResult Saved(ProviderProfile profile) => new(ProfileChangeStatus.Saved, profile, []);

    public static UploadLogoResult Invalid(IReadOnlyList<ProfileError> errors) => new(ProfileChangeStatus.Invalid, null, errors);

    public static UploadLogoResult NotFound() => new(ProfileChangeStatus.NotFound, null, []);

    public static UploadLogoResult ChangedElsewhere() => new(ProfileChangeStatus.ChangedElsewhere, null, []);
}