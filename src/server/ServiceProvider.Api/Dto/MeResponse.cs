namespace ServiceProvider.Api.Dto;

/// <summary>The signed-in user, as returned by <c>GET /api/me</c>.</summary>
/// <param name="Email">The address the user signed up with.</param>
/// <param name="EmailVerified"><c>false</c> until the user follows the confirmation link; the client shows the "Confirm your email" banner while it is <c>false</c>.</param>
/// <param name="ProviderId">The user's Provider: the <c>{id}</c> of the <c>/api/providers/{id}</c> endpoints.</param>
public sealed record MeResponse(string Email, bool EmailVerified, Guid ProviderId)
{
    // The email is personal data and must not end up in logs through the record's generated ToString.
    public override string ToString() =>
        $"{nameof(MeResponse)} {{ EmailVerified = {EmailVerified}, ProviderId = {ProviderId} }}";
}