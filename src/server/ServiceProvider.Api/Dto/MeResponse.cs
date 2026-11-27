namespace ServiceProvider.Api.Dto;

/// <summary>The signed-in user, as returned by <c>GET /api/me</c>.</summary>
/// <param name="Email">The address the user signed up with.</param>
/// <param name="EmailVerified"><c>false</c> until the user follows the confirmation link; the client shows the "Confirm your email" banner while it is <c>false</c>.</param>
/// <param name="ProviderId">The user's Provider: the <c>{id}</c> of the <c>/api/providers/{id}</c> endpoints.</param>
/// <param name="TimeZoneId">The Provider's IANA time zone, e.g. <c>America/Chicago</c>: the client tells "today" and a Visit that is over in it. Null when the Provider row is missing or the read fails; the client then uses the browser's zone.</param>
public sealed record MeResponse(string Email, bool EmailVerified, Guid ProviderId, string? TimeZoneId)
{
    // The email is personal data and must not end up in logs through the record's generated ToString.
    public override string ToString() =>
        $"{nameof(MeResponse)} {{ EmailVerified = {EmailVerified}, ProviderId = {ProviderId}, TimeZoneId = {TimeZoneId} }}";
}