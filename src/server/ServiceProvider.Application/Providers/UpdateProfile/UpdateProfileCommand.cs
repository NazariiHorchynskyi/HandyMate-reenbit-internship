namespace ServiceProvider.Application.Providers.UpdateProfile;

/// <param name="ProviderId">The Provider to change; only the signed-in Provider's own id finds anything.</param>
/// <param name="BusinessName">The business or brand name; optional.</param>
/// <param name="Phones">Every phone number as typed, in the order to save; at least one.</param>
/// <param name="Address">The address; null or all parts empty means no address.</param>
/// <param name="Version">The <see cref="Domain.Providers.Provider.Version"/> the client read.</param>
public sealed record UpdateProfileCommand(
    Guid ProviderId,
    string? BusinessName,
    IReadOnlyList<string?>? Phones,
    ProfileAddressInput? Address,
    int Version);