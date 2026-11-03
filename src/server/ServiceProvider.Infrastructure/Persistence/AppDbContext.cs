using Microsoft.EntityFrameworkCore;

namespace ServiceProvider.Infrastructure.Persistence;

/// <summary>EF Core session for the application's PostgreSQL database. Entities arrive with Story 1.2.</summary>
public sealed class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        // Picks up every IEntityTypeConfiguration<T> in this assembly as entities are added.
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(AppDbContext).Assembly);
    }
}
