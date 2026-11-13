using ServiceProvider.Application.Providers.GetProvider;

namespace ServiceProvider.Application.Providers.UpdateTaxAndTimeZone;

/// <summary>Outcome of a Tax settings and time zone edit: the saved profile, field errors, not found (a missing or another Provider's id), or changed elsewhere (the version is out of date). Expected outcomes, not exceptions; the API maps each one to a response.</summary>
public sealed class UpdateTaxAndTimeZoneResult
{
    private UpdateTaxAndTimeZoneResult(ProfileChangeStatus status, ProviderProfile? profile, IReadOnlyList<ProfileError> errors)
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

    public static UpdateTaxAndTimeZoneResult Saved(ProviderProfile profile) => new(ProfileChangeStatus.Saved, profile, []);

    public static UpdateTaxAndTimeZoneResult Invalid(IReadOnlyList<ProfileError> errors) => new(ProfileChangeStatus.Invalid, null, errors);

    public static UpdateTaxAndTimeZoneResult NotFound() => new(ProfileChangeStatus.NotFound, null, []);

    public static UpdateTaxAndTimeZoneResult ChangedElsewhere() => new(ProfileChangeStatus.ChangedElsewhere, null, []);
}