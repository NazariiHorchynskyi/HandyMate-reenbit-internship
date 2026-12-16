using System.Security.Cryptography;
using System.Text;

using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

using ServiceProvider.Application.Auth.Sessions;
using ServiceProvider.Infrastructure.Auth;
using ServiceProvider.Infrastructure.Identity;
using ServiceProvider.Infrastructure.Persistence;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Infrastructure.Tests.Auth;

/// <summary>
/// The store against a real database: ExecuteUpdate and the unique
/// index work only in SQL Server. Each test creates its own user and deletes it, which deletes its tokens too.
/// </summary>
public sealed class RefreshTokenStoreTests
{
    // Whole seconds and UTC, so values read back from datetimeoffset compare equal.
    private static readonly DateTimeOffset UtcNow = new(2026, 11, 4, 12, 0, 0, TimeSpan.Zero);
    private static readonly DateTimeOffset ExpiresAt = UtcNow + SessionPolicy.RefreshTokenLifetime;

    [Fact]
    public void Hash_is_sha256_of_the_token_text()
    {
        var hash = RefreshTokenStore.Hash("token");

        Assert.Equal(SHA256.HashData(Encoding.UTF8.GetBytes("token")), hash);
        Assert.Equal(RefreshToken.TokenHashLength, hash.Length);
    }

    [Fact]
    public void Store_is_registered_by_AddInfrastructure()
    {
        using var services = InfrastructureServices.Build();
        using var scope = services.CreateScope();

        Assert.IsType<RefreshTokenStore>(scope.ServiceProvider.GetRequiredService<IRefreshTokenStore>());
    }

    [Fact]
    public async Task Create_returns_a_random_43_character_token_and_stores_only_its_hash()
    {
        await using var fixture = await DatabaseFixture.CreateAsync();

        var first = await fixture.Store.CreateAsync(fixture.UserId, Guid.NewGuid(), UtcNow, ExpiresAt, CancellationToken.None);
        var second = await fixture.Store.CreateAsync(fixture.UserId, Guid.NewGuid(), UtcNow, ExpiresAt, CancellationToken.None);

        Assert.Equal(43, first.Token.Length);
        Assert.NotEqual(first.Token, second.Token);
        Assert.Equal(ExpiresAt, first.ExpiresAt);

        var row = await fixture.Db.RefreshTokens.AsNoTracking()
            .SingleAsync(t => t.UserId == fixture.UserId && t.TokenHash == RefreshTokenStore.Hash(first.Token));
        Assert.NotEqual(Encoding.UTF8.GetBytes(first.Token), row.TokenHash);
    }

    [Fact]
    public async Task Find_returns_the_stored_token_and_null_for_an_unknown_one()
    {
        await using var fixture = await DatabaseFixture.CreateAsync();
        var familyId = Guid.NewGuid();
        var issued = await fixture.Store.CreateAsync(fixture.UserId, familyId, UtcNow, ExpiresAt, CancellationToken.None);

        var found = await fixture.Store.FindAsync(issued.Token, CancellationToken.None);
        var unknown = await fixture.Store.FindAsync("unknown-token", CancellationToken.None);

        Assert.NotNull(found);
        Assert.Equal((fixture.UserId, familyId, ExpiresAt), (found.UserId, found.FamilyId, found.ExpiresAt));
        Assert.Null(found.UsedAt);
        Assert.Null(found.RevokedAt);
        Assert.Null(unknown);
    }

    [Fact]
    public async Task TryMarkUsed_succeeds_once()
    {
        await using var fixture = await DatabaseFixture.CreateAsync();
        var token = await fixture.CreateStoredAsync(Guid.NewGuid());

        Assert.True(await fixture.Store.TryMarkUsedAsync(token.Id, UtcNow, CancellationToken.None));
        Assert.False(await fixture.Store.TryMarkUsedAsync(token.Id, UtcNow, CancellationToken.None));

        var used = await fixture.FindAsync(token.Id);
        Assert.Equal(UtcNow, used.UsedAt);
    }

    [Fact]
    public async Task TryMarkUsed_lets_only_one_of_many_parallel_requests_win()
    {
        await using var fixture = await DatabaseFixture.CreateAsync();
        var token = await fixture.CreateStoredAsync(Guid.NewGuid());

        // Each request has its own scope (its own DbContext and connection), like parallel HTTP requests.
        var attempts = Enumerable.Range(0, 5).Select(async _ =>
        {
            using var scope = fixture.Services.CreateScope();
            var store = scope.ServiceProvider.GetRequiredService<IRefreshTokenStore>();
            return await store.TryMarkUsedAsync(token.Id, UtcNow, CancellationToken.None);
        });

        var results = await Task.WhenAll(attempts);

        Assert.Single(results, won => won);
    }

    [Fact]
    public async Task TryMarkUsed_fails_for_a_revoked_token()
    {
        await using var fixture = await DatabaseFixture.CreateAsync();
        var familyId = Guid.NewGuid();
        var token = await fixture.CreateStoredAsync(familyId);
        await fixture.Store.RevokeFamilyAsync(familyId, UtcNow, RefreshTokenRevocationReason.SignOut, CancellationToken.None);

        Assert.False(await fixture.Store.TryMarkUsedAsync(token.Id, UtcNow, CancellationToken.None));
    }

    [Fact]
    public async Task RevokeFamily_revokes_only_that_family()
    {
        await using var fixture = await DatabaseFixture.CreateAsync();
        var familyId = Guid.NewGuid();
        var first = await fixture.CreateStoredAsync(familyId);
        var second = await fixture.CreateStoredAsync(familyId);
        var otherFamily = await fixture.CreateStoredAsync(Guid.NewGuid());

        await fixture.Store.RevokeFamilyAsync(familyId, UtcNow, RefreshTokenRevocationReason.SignOut, CancellationToken.None);

        Assert.Equal(UtcNow, (await fixture.FindAsync(first.Id)).RevokedAt);
        Assert.Equal(UtcNow, (await fixture.FindAsync(second.Id)).RevokedAt);
        Assert.Null((await fixture.FindAsync(otherFamily.Id)).RevokedAt);
    }

    [Fact]
    public async Task RevokeFamily_warns_only_for_reuse()
    {
        await using var fixture = await DatabaseFixture.CreateAsync();
        var logger = new ListLogger<RefreshTokenStore>();
        var store = new RefreshTokenStore(fixture.Db, logger);
        var signedOut = Guid.NewGuid();
        var reused = Guid.NewGuid();
        await fixture.CreateStoredAsync(signedOut);
        await fixture.CreateStoredAsync(reused);

        await store.RevokeFamilyAsync(signedOut, UtcNow, RefreshTokenRevocationReason.SignOut, CancellationToken.None);
        await store.RevokeFamilyAsync(reused, UtcNow, RefreshTokenRevocationReason.ReuseDetected, CancellationToken.None);

        Assert.Collection(
            logger.Entries,
            entry =>
            {
                Assert.Equal(LogLevel.Information, entry.Level);
                Assert.Contains(signedOut.ToString(), entry.Message, StringComparison.Ordinal);
            },
            entry =>
            {
                Assert.Equal(LogLevel.Warning, entry.Level);
                Assert.Contains(reused.ToString(), entry.Message, StringComparison.Ordinal);
            });
    }

    [Fact]
    public async Task RevokeAll_revokes_every_token_of_the_user_only()
    {
        await using var fixture = await DatabaseFixture.CreateAsync();
        await using var otherUser = await DatabaseFixture.CreateAsync();
        var first = await fixture.CreateStoredAsync(Guid.NewGuid());
        var second = await fixture.CreateStoredAsync(Guid.NewGuid());
        var otherUsers = await otherUser.CreateStoredAsync(Guid.NewGuid());

        await fixture.Store.RevokeAllAsync(fixture.UserId, UtcNow, CancellationToken.None);

        Assert.Equal(UtcNow, (await fixture.FindAsync(first.Id)).RevokedAt);
        Assert.Equal(UtcNow, (await fixture.FindAsync(second.Id)).RevokedAt);
        Assert.Null((await otherUser.FindAsync(otherUsers.Id)).RevokedAt);
    }

    [Fact]
    public async Task IsSessionActive_is_true_until_the_session_is_revoked_also_after_a_rotation()
    {
        await using var fixture = await DatabaseFixture.CreateAsync();
        var familyId = Guid.NewGuid();
        var first = await fixture.CreateStoredAsync(familyId);
        await fixture.Store.TryMarkUsedAsync(first.Id, UtcNow, CancellationToken.None);
        await fixture.CreateStoredAsync(familyId);

        var rotated = await fixture.Store.IsSessionActiveAsync(fixture.UserId, familyId, CancellationToken.None);
        await fixture.Store.RevokeFamilyAsync(familyId, UtcNow, RefreshTokenRevocationReason.SignOut, CancellationToken.None);
        var revoked = await fixture.Store.IsSessionActiveAsync(fixture.UserId, familyId, CancellationToken.None);

        Assert.True(rotated);
        Assert.False(revoked);
    }

    [Fact]
    public async Task IsSessionActive_is_false_for_an_unknown_session_and_for_another_users_one()
    {
        await using var fixture = await DatabaseFixture.CreateAsync();
        await using var otherUser = await DatabaseFixture.CreateAsync();
        var familyId = Guid.NewGuid();
        await otherUser.CreateStoredAsync(familyId);

        Assert.False(await fixture.Store.IsSessionActiveAsync(fixture.UserId, Guid.NewGuid(), CancellationToken.None));
        Assert.False(await fixture.Store.IsSessionActiveAsync(fixture.UserId, familyId, CancellationToken.None));
    }

    private sealed class DatabaseFixture : IAsyncDisposable
    {
        private readonly IServiceScope _scope;

        private DatabaseFixture(Microsoft.Extensions.DependencyInjection.ServiceProvider services, Guid userId)
        {
            Services = services;
            UserId = userId;
            _scope = services.CreateScope();
        }

        public Microsoft.Extensions.DependencyInjection.ServiceProvider Services { get; }

        public Guid UserId { get; }

        public AppDbContext Db => _scope.ServiceProvider.GetRequiredService<AppDbContext>();

        public IRefreshTokenStore Store => _scope.ServiceProvider.GetRequiredService<IRefreshTokenStore>();

        public static async Task<DatabaseFixture> CreateAsync()
        {
            var services = InfrastructureServices.Build(new Dictionary<string, string?>
            {
                ["ConnectionStrings:Default"] = await SqlServerTestDatabase.GetConnectionStringAsync(),
            });

            // A user row for the foreign key; a unique email so tests do not collide.
            var email = $"refresh-store-{Guid.NewGuid():N}@example.com";
            var user = new ApplicationUser
            {
                UserName = email,
                NormalizedUserName = email.ToUpperInvariant(),
                Email = email,
                NormalizedEmail = email.ToUpperInvariant(),
            };

            using (var scope = services.CreateScope())
            {
                var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
                db.Users.Add(user);
                await db.SaveChangesAsync();
            }

            return new DatabaseFixture(services, user.Id);
        }

        public async Task<StoredRefreshToken> CreateStoredAsync(Guid familyId)
        {
            var issued = await Store.CreateAsync(UserId, familyId, UtcNow, ExpiresAt, CancellationToken.None);
            return (await Store.FindAsync(issued.Token, CancellationToken.None))!;
        }

        public Task<RefreshToken> FindAsync(Guid tokenId) =>
            Db.RefreshTokens.AsNoTracking().SingleAsync(t => t.Id == tokenId);

        public async ValueTask DisposeAsync()
        {
            // Cascade delete removes the user's tokens.
            await Db.Users.Where(u => u.Id == UserId).ExecuteDeleteAsync();
            _scope.Dispose();
            await Services.DisposeAsync();
        }
    }
}