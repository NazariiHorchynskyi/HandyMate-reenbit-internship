namespace ServiceProvider.Application.Auth;

/// <summary>Issues the tokens a signed-in Provider uses to call the API.</summary>
public interface ITokenService
{
    /// <summary>Issues a short-lived access token (1 hour, decision D4) for the user and their Provider.</summary>
    AccessToken IssueAccessToken(Guid userId, Guid providerId);
}

/// <param name="Token">The signed JWT, sent as <c>Authorization: Bearer &lt;token&gt;</c>.</param>
/// <param name="ExpiresAt">When the token stops working (UTC), so the client knows when to refresh.</param>
public sealed record AccessToken(string Token, DateTimeOffset ExpiresAt);