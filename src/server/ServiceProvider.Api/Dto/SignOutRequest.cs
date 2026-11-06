namespace ServiceProvider.Api.Dto;

/// <summary>Body of <c>POST /api/auth/sign-out</c>.</summary>
/// <param name="RefreshToken">The refresh token of this device. Its sign-in (family) is ended.</param>
public sealed record SignOutRequest(string? RefreshToken)
{
    // The token is a secret: it must never end up in logs through the generated ToString.
    public override string ToString() => nameof(SignOutRequest);
}