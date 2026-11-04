using System.Security.Cryptography;

namespace ServiceProvider.Infrastructure.Identity;

/// <summary>
/// One refresh token, stored as its SHA-256 hash, never as the token itself (Design Note 1.3-T2, decision 3).
/// Each token is used once: redeeming it marks it used and creates the next token of the same family.
/// </summary>
public sealed class RefreshToken
{
    /// <summary>SHA-256 hash size: the column is <c>binary(32)</c>.</summary>
    public const int TokenHashLength = SHA256.HashSizeInBytes;

    // Used by EF Core to materialize rows; application code uses Create.
    private RefreshToken()
    {
        TokenHash = [];
    }

    public Guid Id { get; private set; }

    /// <summary>The Identity user the token signs in.</summary>
    public Guid UserId { get; private set; }

    /// <summary>
    /// The same for every token since one sign-in. Reusing an old token of the family revokes the whole family.
    /// </summary>
    public Guid FamilyId { get; private set; }

    /// <summary>SHA-256 of the token the client holds.</summary>
    public byte[] TokenHash { get; private set; }

    public DateTimeOffset CreatedAt { get; private set; }

    public DateTimeOffset ExpiresAt { get; private set; }

    /// <summary>When the token was exchanged for a new pair; null while it is still unused.</summary>
    public DateTimeOffset? UsedAt { get; private set; }

    /// <summary>When the token was cancelled (reuse detected, sign-out); null while it is valid.</summary>
    public DateTimeOffset? RevokedAt { get; private set; }

    public static RefreshToken Create(
        Guid userId,
        Guid familyId,
        byte[] tokenHash,
        DateTimeOffset utcNow,
        DateTimeOffset expiresAt)
    {
        ArgumentNullException.ThrowIfNull(tokenHash);

        if (userId == Guid.Empty)
        {
            throw new ArgumentException("User id is required.", nameof(userId));
        }

        if (familyId == Guid.Empty)
        {
            throw new ArgumentException("Family id is required.", nameof(familyId));
        }

        if (tokenHash.Length != TokenHashLength)
        {
            throw new ArgumentException($"Token hash must be {TokenHashLength} bytes.", nameof(tokenHash));
        }

        // SQL Server datetimeoffset keeps any offset as given; all token times are UTC.
        if (utcNow.Offset != TimeSpan.Zero || expiresAt.Offset != TimeSpan.Zero)
        {
            throw new ArgumentException("Times must be in UTC.", nameof(utcNow));
        }

        if (expiresAt <= utcNow)
        {
            throw new ArgumentException("Expiry must be after the creation time.", nameof(expiresAt));
        }

        return new RefreshToken
        {
            // Version 7 GUIDs are time-ordered, which keeps the primary key index compact.
            Id = Guid.CreateVersion7(utcNow),
            UserId = userId,
            FamilyId = familyId,
            TokenHash = tokenHash,
            CreatedAt = utcNow,
            ExpiresAt = expiresAt,
        };
    }
}