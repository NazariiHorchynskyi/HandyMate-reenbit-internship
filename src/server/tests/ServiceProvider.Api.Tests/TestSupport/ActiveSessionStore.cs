using ServiceProvider.Application.Auth.Sessions;

namespace ServiceProvider.Api.Tests.TestSupport;

/// <summary>
/// For tests with no database: every session is active, so a token made by the test is accepted. Anything else needs a
/// database and throws, as a call to the unreachable one would.
/// </summary>
internal class ActiveSessionStore : IRefreshTokenStore
{
    public virtual Task<bool> IsSessionActiveAsync(Guid userId, Guid familyId, CancellationToken cancellationToken) =>
        Task.FromResult(true);

    public Task<IssuedRefreshToken> CreateAsync(
        Guid userId,
        Guid familyId,
        DateTimeOffset utcNow,
        DateTimeOffset expiresAt,
        CancellationToken cancellationToken) => throw NeedsDatabase();

    public Task<StoredRefreshToken?> FindAsync(string token, CancellationToken cancellationToken) => throw NeedsDatabase();

    public Task<bool> TryMarkUsedAsync(Guid tokenId, DateTimeOffset utcNow, CancellationToken cancellationToken) =>
        throw NeedsDatabase();

    public Task RevokeFamilyAsync(
        Guid familyId,
        DateTimeOffset utcNow,
        RefreshTokenRevocationReason reason,
        CancellationToken cancellationToken) => throw NeedsDatabase();

    public Task RevokeAllAsync(Guid userId, DateTimeOffset utcNow, CancellationToken cancellationToken) =>
        throw NeedsDatabase();

    private static NotSupportedException NeedsDatabase() => new("This test has no database.");
}