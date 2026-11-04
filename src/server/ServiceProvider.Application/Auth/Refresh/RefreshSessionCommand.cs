namespace ServiceProvider.Application.Auth.Refresh;

/// <param name="RefreshToken">The refresh token the client holds.</param>
public sealed record RefreshSessionCommand(string? RefreshToken)
{
    // The token is a secret: it must never end up in logs through the generated ToString.
    public override string ToString() => nameof(RefreshSessionCommand);
}