namespace ServiceProvider.Application.Auth.SignOut;

/// <param name="RefreshToken">The refresh token the client holds on this device.</param>
public sealed record SignOutCommand(string? RefreshToken)
{
    // The token is a secret: it must never end up in logs through the generated ToString.
    public override string ToString() => nameof(SignOutCommand);
}