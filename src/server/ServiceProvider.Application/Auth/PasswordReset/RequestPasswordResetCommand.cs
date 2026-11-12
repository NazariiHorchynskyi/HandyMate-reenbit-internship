namespace ServiceProvider.Application.Auth.PasswordReset;

/// <param name="Email">The email typed on the "Forgot password" screen, as received. Personal data: never logged.</param>
public sealed record RequestPasswordResetCommand(string Email)
{
    // The email must never end up in logs through the record's generated ToString.
    public override string ToString() => nameof(RequestPasswordResetCommand);
}