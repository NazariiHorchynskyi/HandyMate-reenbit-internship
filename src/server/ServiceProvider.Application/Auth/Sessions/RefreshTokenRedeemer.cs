using System.Diagnostics.CodeAnalysis;

namespace ServiceProvider.Application.Auth.Sessions;

/// <summary>
/// Exchanges a refresh token for its owner, once: the rules of rotation and reuse detection
/// (Design Note 1.3-T2, decisions 3 and 4). The refresh handler then issues the next pair in the same family.
/// </summary>
public sealed class RefreshTokenRedeemer(IRefreshTokenStore store, TimeProvider timeProvider)
{
    public async Task<RefreshTokenRedemption> RedeemAsync(string? token, CancellationToken cancellationToken)
    {
        if (!IsWellFormed(token))
        {
            return RefreshTokenRedemption.Invalid;
        }

        var stored = await store.FindAsync(token, cancellationToken);
        var utcNow = timeProvider.GetUtcNow();

        if (stored is null || stored.RevokedAt is not null || stored.ExpiresAt <= utcNow)
        {
            return RefreshTokenRedemption.Invalid;
        }

        if (stored.UsedAt is { } usedAt)
        {
            // Within the grace period it is most likely a second tab with the same token: reject only this request.
            if (utcNow - usedAt <= SessionPolicy.RefreshReuseGracePeriod)
            {
                return RefreshTokenRedemption.Invalid;
            }

            // Used again later: someone else has a copy. Revoke the whole family, so neither the attacker nor
            // the user can keep it; the user signs in again.
            await store.RevokeFamilyAsync(
                stored.FamilyId, utcNow, RefreshTokenRevocationReason.ReuseDetected, cancellationToken);
            return RefreshTokenRedemption.ReuseDetected;
        }

        // Atomic: of two parallel requests with the same token only one marks it used.
        // The other one lost the race a moment ago, which is the grace period case.
        if (!await store.TryMarkUsedAsync(stored.Id, utcNow, cancellationToken))
        {
            return RefreshTokenRedemption.Invalid;
        }

        return RefreshTokenRedemption.Redeemed(stored.UserId, stored.FamilyId);
    }

    /// <summary>False for input no issued token can match (empty or too long); checked without a database call.</summary>
    public static bool IsWellFormed([NotNullWhen(true)] string? token) =>
        !string.IsNullOrWhiteSpace(token) && token.Length <= SessionPolicy.RefreshTokenMaxLength;
}

/// <summary>The result of <see cref="RefreshTokenRedeemer.RedeemAsync"/>.</summary>
public sealed record RefreshTokenRedemption(RefreshTokenRedemptionOutcome Outcome, Guid UserId, Guid FamilyId)
{
    public static RefreshTokenRedemption Invalid { get; } = new(RefreshTokenRedemptionOutcome.Invalid, Guid.Empty, Guid.Empty);

    public static RefreshTokenRedemption ReuseDetected { get; } =
        new(RefreshTokenRedemptionOutcome.ReuseDetected, Guid.Empty, Guid.Empty);

    public bool Succeeded => Outcome == RefreshTokenRedemptionOutcome.Redeemed;

    public static RefreshTokenRedemption Redeemed(Guid userId, Guid familyId) =>
        new(RefreshTokenRedemptionOutcome.Redeemed, userId, familyId);
}

public enum RefreshTokenRedemptionOutcome
{
    /// <summary>The token was valid and is now used; a new pair can be issued.</summary>
    Redeemed,

    /// <summary>Unknown, expired, revoked, or reused within the grace period.</summary>
    Invalid,

    /// <summary>An already rotated token was used after the grace period; its family is revoked.</summary>
    ReuseDetected,
}