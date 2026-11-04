using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

using ServiceProvider.Application.Auth.Sessions;
using ServiceProvider.Application.Persistence;
using ServiceProvider.Infrastructure.Identity;
using ServiceProvider.Infrastructure.Persistence;

namespace ServiceProvider.Infrastructure.Tests.Persistence;

/// <summary>Commit and rollback against a real database (opt-in with <c>TEST_CONNECTION_STRING</c>).</summary>
public sealed class UnitOfWorkTests
{
    private static readonly DateTimeOffset UtcNow = new(2026, 11, 4, 12, 0, 0, TimeSpan.Zero);

    [Fact]
    public void UnitOfWork_is_registered_by_AddInfrastructure()
    {
        using var services = InfrastructureServices.Build();
        using var scope = services.CreateScope();

        Assert.IsType<UnitOfWork>(scope.ServiceProvider.GetRequiredService<IUnitOfWork>());
    }

    [RequiresDatabaseFact]
    public async Task Both_kinds_of_writes_are_committed_together()
    {
        await using var fixture = await Fixture.CreateAsync();
        var familyId = Guid.NewGuid();
        var existing = await fixture.CreateTokenAsync(familyId);

        // The refresh shape: an ExecuteUpdate (mark used) and a SaveChanges insert (the new token).
        await fixture.UnitOfWork.ExecuteInTransactionAsync(
            async token =>
            {
                await fixture.Store.TryMarkUsedAsync(existing, UtcNow, token);
                await fixture.Store.CreateAsync(fixture.UserId, familyId, UtcNow, UtcNow.AddDays(7), token);
                return true;
            },
            CancellationToken.None);

        Assert.Equal(2, await fixture.CountTokensAsync());
        Assert.NotNull((await fixture.ReadTokenAsync(existing)).UsedAt);
    }

    [RequiresDatabaseFact]
    public async Task An_exception_rolls_back_both_kinds_of_writes()
    {
        await using var fixture = await Fixture.CreateAsync();
        var familyId = Guid.NewGuid();
        var existing = await fixture.CreateTokenAsync(familyId);

        await Assert.ThrowsAsync<InvalidOperationException>(() => fixture.UnitOfWork.ExecuteInTransactionAsync<bool>(
            async token =>
            {
                await fixture.Store.TryMarkUsedAsync(existing, UtcNow, token);
                await fixture.Store.CreateAsync(fixture.UserId, familyId, UtcNow, UtcNow.AddDays(7), token);
                throw new InvalidOperationException("Simulated failure after both writes.");
            },
            CancellationToken.None));

        // Read through a new scope: the failed one may still have tracked entities.
        await using var check = await fixture.NewScopeAsync();
        Assert.Equal(1, await check.CountTokensAsync());
        Assert.Null((await check.ReadTokenAsync(existing)).UsedAt);
    }

    private sealed class Fixture : IAsyncDisposable
    {
        private readonly Microsoft.Extensions.DependencyInjection.ServiceProvider _services;
        private readonly IServiceScope _scope;
        private readonly bool _ownsUser;

        private Fixture(Microsoft.Extensions.DependencyInjection.ServiceProvider services, Guid userId, bool ownsUser)
        {
            _services = services;
            _scope = services.CreateScope();
            UserId = userId;
            _ownsUser = ownsUser;
        }

        public Guid UserId { get; }

        public IUnitOfWork UnitOfWork => _scope.ServiceProvider.GetRequiredService<IUnitOfWork>();

        public IRefreshTokenStore Store => _scope.ServiceProvider.GetRequiredService<IRefreshTokenStore>();

        private AppDbContext Db => _scope.ServiceProvider.GetRequiredService<AppDbContext>();

        public static async Task<Fixture> CreateAsync()
        {
            var services = InfrastructureServices.Build(new Dictionary<string, string?>
            {
                ["ConnectionStrings:Default"] = RequiresDatabaseFactAttribute.ConnectionString,
            });
            var email = $"unit-of-work-{Guid.NewGuid():N}@example.com";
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

            return new Fixture(services, user.Id, ownsUser: true);
        }

        /// <summary>The same user and services, in a fresh scope; does not delete the user.</summary>
        public Task<Fixture> NewScopeAsync() => Task.FromResult(new Fixture(_services, UserId, ownsUser: false));

        public async Task<Guid> CreateTokenAsync(Guid familyId)
        {
            var issued = await Store.CreateAsync(UserId, familyId, UtcNow, UtcNow.AddDays(7), CancellationToken.None);
            return (await Store.FindAsync(issued.Token, CancellationToken.None))!.Id;
        }

        public Task<int> CountTokensAsync() => Db.RefreshTokens.CountAsync(t => t.UserId == UserId);

        public Task<RefreshToken> ReadTokenAsync(Guid tokenId) =>
            Db.RefreshTokens.AsNoTracking().SingleAsync(t => t.Id == tokenId);

        public async ValueTask DisposeAsync()
        {
            if (_ownsUser)
            {
                // Cascade delete removes the user's tokens.
                using var cleanup = _services.CreateScope();
                await cleanup.ServiceProvider.GetRequiredService<AppDbContext>()
                    .Users.Where(u => u.Id == UserId).ExecuteDeleteAsync();
            }

            _scope.Dispose();
            if (_ownsUser)
            {
                await _services.DisposeAsync();
            }
        }
    }
}