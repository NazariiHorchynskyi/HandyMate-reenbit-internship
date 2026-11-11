namespace ServiceProvider.Application.Auth.GetMe;

/// <param name="UserId">The signed-in user (the <c>sub</c> claim of the access token).</param>
public sealed record GetMeQuery(Guid UserId);

/// <param name="Email">The address the user signed up with. Personal data: never logged.</param>
/// <param name="EmailVerified">True once the user followed the confirmation link.</param>
public sealed record GetMeResult(string Email, bool EmailVerified)
{
    // The email is personal data and must not end up in logs through the record's generated ToString.
    public override string ToString() => $"{nameof(GetMeResult)} {{ EmailVerified = {EmailVerified} }}";
}