namespace ServiceProvider.Api.Dto;

/// <summary>The user is signed in: a JWT access token for the <c>Authorization: Bearer</c> header.</summary>
/// <param name="AccessToken">The JWT access token.</param>
/// <param name="AccessTokenExpiresAt">When the token expires (UTC), 1 hour after it was issued (D4).</param>
public sealed record AccessTokenResponse(string AccessToken, DateTimeOffset AccessTokenExpiresAt);