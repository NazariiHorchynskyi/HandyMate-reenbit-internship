namespace ServiceProvider.Application.Providers.UpdateProfile;

/// <param name="ProviderId">The Provider to change; only the signed-in Provider's own id finds anything.</param>
/// <param name="BusinessName">The business or brand name; required.</param>
/// <param name="Phones">Every phone number as typed, in the order to save; 1 to 2.</param>
/// <param name="Address">The address as one line of text, as typed; null or empty means no address.</param>
/// <param name="Email">The business email as typed; null or empty means no email.</param>
/// <param name="Version">The <see cref="Domain.Providers.Provider.Version"/> the client read.</param>
public sealed record UpdateProfileCommand(
    Guid ProviderId,
    string? BusinessName,
    IReadOnlyList<string?>? Phones,
    string? Address,
    string? Email,
    int Version);