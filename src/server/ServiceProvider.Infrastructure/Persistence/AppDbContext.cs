using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

using ServiceProvider.Domain.Providers;
using ServiceProvider.Infrastructure.Identity;

namespace ServiceProvider.Infrastructure.Persistence;

/// <summary>
/// EF Core session for the application's SQL Server database, including the Identity user tables.
/// </summary>
/// <remarks>
/// <see cref="IdentityUserContext{TUser, TKey}"/> maps users, claims, logins and tokens, without role tables:
/// no story needs roles yet. Switch to IdentityDbContext when one does (e.g. Epic 10 Admin).
/// </remarks>
public sealed class AppDbContext(DbContextOptions<AppDbContext> options)
    : IdentityUserContext<ApplicationUser, Guid>(options)
{
    public DbSet<Provider> Providers => Set<Provider>();

    /// <summary>Refresh tokens as SHA-256 hashes (Story 1.3).</summary>
    public DbSet<RefreshToken> RefreshTokens => Set<RefreshToken>();

    protected override void OnModelCreating(ModelBuilder builder)
    {
        // Identity's model first, so the configurations below can change it (e.g. the unique email index).
        base.OnModelCreating(builder);

        // Picks up every IEntityTypeConfiguration<T> in this assembly.
        builder.ApplyConfigurationsFromAssembly(typeof(AppDbContext).Assembly);
    }
}