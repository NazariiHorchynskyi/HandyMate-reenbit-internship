namespace ServiceProvider.Application.Auth;

/// <summary>Issues the tokens a signed-in Provider uses to call the API.</summary>
public interface ITokenService
{
    /// <summary>Issues a short-lived access token (1 hour, decision D4) for the user and their Provider.</summary>
    /// <param name="userId">The Identity user.</param>
    /// <param name="providerId">The user's Provider.</param>
    /// <param name="sessionId">The sign-in the token belongs to: the family of the refresh token issued with it.</param>
    AccessToken IssueAccessToken(Guid userId, Guid providerId, Guid sessionId);
}

/// <param name="Token">The signed JWT, sent as <c>Authorization: Bearer &lt;token&gt;</c>.</param>
/// <param name="ExpiresAt">When the token stops working (UTC), so the client knows when to refresh.</param>
public sealed record AccessToken(string Token, DateTimeOffset ExpiresAt);