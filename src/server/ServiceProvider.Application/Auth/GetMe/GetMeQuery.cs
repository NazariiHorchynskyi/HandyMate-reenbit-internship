namespace ServiceProvider.Application.Auth.GetMe;

/// <param name="UserId">The signed-in user (the <c>sub</c> claim of the access token).</param>
/// <param name="ProviderId">The user's Provider (the <c>provider_id</c> claim of the access token, checked when the token was validated).</param>
public sealed record GetMeQuery(Guid UserId, Guid ProviderId);

/// <param name="Email">The address the user signed up with. Personal data: never logged.</param>
/// <param name="EmailVerified">True once the user followed the confirmation link.</param>
/// <param name="ProviderId">The user's Provider, as in the query.</param>
/// <param name="TimeZoneId">
/// The Provider's IANA time zone, e.g. <c>America/Chicago</c> (Story 1.8): where its Visits are over; null when the
/// Provider row is missing or the read fails (the client then uses the browser's zone).
/// </param>
public sealed record GetMeResult(string Email, bool EmailVerified, Guid ProviderId, string? TimeZoneId)
{
    // The email is personal data and must not end up in logs through the record's generated ToString.
    public override string ToString() =>
        $"{nameof(GetMeResult)} {{ EmailVerified = {EmailVerified}, ProviderId = {ProviderId}, TimeZoneId = {TimeZoneId} }}";
}