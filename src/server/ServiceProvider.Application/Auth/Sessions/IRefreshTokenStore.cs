namespace ServiceProvider.Application.Auth.Sessions;

/// <summary>
/// Stores refresh tokens (implemented in Infrastructure). Only a hash of each token is stored, so the store
/// creates the token and hashes what the client sends; callers never see a hash.
/// The rules for using a token (expiry, reuse, grace period) are in <see cref="RefreshTokenRedeemer"/>.
/// </summary>
public interface IRefreshTokenStore
{
    /// <summary>Creates a new random token for the user in the given family and returns it once.</summary>
    Task<IssuedRefreshToken> CreateAsync(
        Guid userId,
        Guid familyId,
        DateTimeOffset utcNow,
        DateTimeOffset expiresAt,
        CancellationToken cancellationToken);

    /// <summary>Finds the stored token the client sent, or null if there is none.</summary>
    Task<StoredRefreshToken?> FindAsync(string token, CancellationToken cancellationToken);

    /// <summary>
    /// Marks the token used if it is still unused and not revoked, in one atomic update.
    /// False means a parallel request used or revoked it first.
    /// </summary>
    Task<bool> TryMarkUsedAsync(Guid tokenId, DateTimeOffset utcNow, CancellationToken cancellationToken);

    /// <summary>Revokes every token of the family: an old token was used again (possible theft).</summary>
    Task RevokeFamilyAsync(Guid familyId, DateTimeOffset utcNow, CancellationToken cancellationToken);

    /// <summary>
    /// Revokes every token of the user. No caller yet: sign-out (1.3-T6) and signing out other sessions
    /// after a password change (Story 1.9) will use it.
    /// </summary>
    Task RevokeAllAsync(Guid userId, DateTimeOffset utcNow, CancellationToken cancellationToken);
}

/// <param name="Token">The token for the client. It is not stored and cannot be read again.</param>
/// <param name="ExpiresAt">When it stops working (UTC).</param>
public sealed record IssuedRefreshToken(string Token, DateTimeOffset ExpiresAt);

/// <summary>What is stored about a token, without its hash.</summary>
public sealed record StoredRefreshToken(
    Guid Id,
    Guid UserId,
    Guid FamilyId,
    DateTimeOffset ExpiresAt,
    DateTimeOffset? UsedAt,
    DateTimeOffset? RevokedAt);