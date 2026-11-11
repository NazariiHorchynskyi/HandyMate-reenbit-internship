namespace ServiceProvider.Application.Auth.SignIn;

/// <param name="Email">The sign-in email.</param>
/// <param name="Password">The password.</param>
public sealed record SignInCommand(string Email, string Password)
{
    // Neither the password nor the email (personal data) may end up in logs through the generated ToString.
    public override string ToString() => nameof(SignInCommand);
}