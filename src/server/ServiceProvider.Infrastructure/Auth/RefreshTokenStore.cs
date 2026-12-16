using System.Buffers.Text;
using System.Security.Cryptography;
using System.Text;

using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

using ServiceProvider.Application.Auth.Sessions;
using ServiceProvider.Infrastructure.Identity;
using ServiceProvider.Infrastructure.Persistence;

namespace ServiceProvider.Infrastructure.Auth;

/// <summary>
/// Refresh tokens in SQL Server. A token is 32 random bytes in Base64Url; only its SHA-256 hash is stored,
/// so a copy of the database contains no working token (Design Note 1.3-T2, decision 3).
/// </summary>
public sealed partial class RefreshTokenStore(AppDbContext dbContext, ILogger<RefreshTokenStore> logger) : IRefreshTokenStore
{
    /// <summary>256 bits: cannot be guessed, so a fast hash (SHA-256) is enough; no salt or slow hash needed.</summary>
    public const int TokenBytes = 32;

    public async Task<IssuedRefreshToken> CreateAsync(
        Guid userId,
        Guid familyId,
        DateTimeOffset utcNow,
        DateTimeOffset expiresAt,
        CancellationToken cancellationToken)
    {
        var token = Base64Url.EncodeToString(RandomNumberGenerator.GetBytes(TokenBytes));

        dbContext.RefreshTokens.Add(RefreshToken.Create(userId, familyId, Hash(token), utcNow, expiresAt));
        await dbContext.SaveChangesAsync(cancellationToken);

        return new IssuedRefreshToken(token, expiresAt);
    }

    public Task<StoredRefreshToken?> FindAsync(string token, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(token);

        var hash = Hash(token);

        return dbContext.RefreshTokens
            .AsNoTracking()
            .Where(t => t.TokenHash == hash)
            .Select(t => new StoredRefreshToken(t.Id, t.UserId, t.FamilyId, t.ExpiresAt, t.UsedAt, t.RevokedAt))
            .SingleOrDefaultAsync(cancellationToken);
    }

    public async Task<bool> TryMarkUsedAsync(Guid tokenId, DateTimeOffset utcNow, CancellationToken cancellationToken)
    {
        // One UPDATE ... WHERE UsedAt IS NULL: the database decides which of two parallel requests wins.
        var updated = await dbContext.RefreshTokens
            .Where(t => t.Id == tokenId && t.UsedAt == null && t.RevokedAt == null)
            .ExecuteUpdateAsync(setters => setters.SetProperty(t => t.UsedAt, utcNow), cancellationToken);

        return updated == 1;
    }

    public async Task RevokeFamilyAsync(
        Guid familyId,
        DateTimeOffset utcNow,
        RefreshTokenRevocationReason reason,
        CancellationToken cancellationToken)
    {
        var revoked = await dbContext.RefreshTokens
            .Where(t => t.FamilyId == familyId && t.RevokedAt == null)
            .ExecuteUpdateAsync(setters => setters.SetProperty(t => t.RevokedAt, utcNow), cancellationToken);

        // Only ids, never a token. Reuse is a warning, so a pattern of possible theft can be noticed;
        // a sign-out is normal and must not look like one.
        if (reason == RefreshTokenRevocationReason.ReuseDetected)
        {
            LogFamilyRevokedAfterReuse(logger, familyId, revoked);
        }
        else
        {
            LogFamilyRevokedOnSignOut(logger, familyId, revoked);
        }
    }

    public Task RevokeAllAsync(Guid userId, DateTimeOffset utcNow, CancellationToken cancellationToken) =>
        dbContext.RefreshTokens
            .Where(t => t.UserId == userId && t.RevokedAt == null)
            .ExecuteUpdateAsync(setters => setters.SetProperty(t => t.RevokedAt, utcNow), cancellationToken);

    // Expiry is not checked: an access token never outlives the refresh token issued with it.
    public Task<bool> IsSessionActiveAsync(Guid userId, Guid familyId, CancellationToken cancellationToken) =>
        dbContext.RefreshTokens.AnyAsync(
            t => t.FamilyId == familyId && t.UserId == userId && t.RevokedAt == null,
            cancellationToken);

    /// <summary>SHA-256 of the token text, as stored in <c>RefreshTokens.TokenHash</c>.</summary>
    internal static byte[] Hash(string token) => SHA256.HashData(Encoding.UTF8.GetBytes(token));

    [LoggerMessage(
        Level = LogLevel.Warning,
        Message = "A used refresh token was presented again; revoked {Count} tokens of family {FamilyId}.")]
    private static partial void LogFamilyRevokedAfterReuse(ILogger logger, Guid familyId, int count);

    [LoggerMessage(
        Level = LogLevel.Information,
        Message = "Signed out; revoked {Count} tokens of family {FamilyId}.")]
    private static partial void LogFamilyRevokedOnSignOut(ILogger logger, Guid familyId, int count);
}