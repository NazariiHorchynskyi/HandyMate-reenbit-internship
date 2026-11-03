namespace ServiceProvider.Application.Auth.SignUp;

/// <param name="Email">The sign-in email.</param>
/// <param name="Password">The password, checked against <see cref="PasswordPolicy"/>.</param>
/// <param name="TimeZoneId">IANA time zone detected by the browser; may be missing.</param>
public sealed record SignUpCommand(string Email, string Password, string? TimeZoneId)
{
    // The password must never end up in logs through the record's generated ToString.
    public override string ToString() => $"{nameof(SignUpCommand)} {{ TimeZoneId = {TimeZoneId} }}";
}

/// <summary>The new user is signed in: the access token is returned right away.</summary>
public sealed record SignUpResponse(string AccessToken, DateTimeOffset AccessTokenExpiresAt);