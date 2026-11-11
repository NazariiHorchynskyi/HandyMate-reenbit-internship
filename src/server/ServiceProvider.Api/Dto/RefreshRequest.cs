namespace ServiceProvider.Api.Dto;

/// <summary>Body of <c>POST /api/auth/refresh</c>.</summary>
/// <param name="RefreshToken">The refresh token from the last sign-in, sign-up or refresh. It works once.</param>
public sealed record RefreshRequest(string? RefreshToken)
{
    // The token is a secret: it must never end up in logs through the generated ToString.
    public override string ToString() => nameof(RefreshRequest);
}