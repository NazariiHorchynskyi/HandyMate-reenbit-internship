using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

using ServiceProvider.Domain.Providers;
using ServiceProvider.Infrastructure.Persistence;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Infrastructure.Tests.Persistence;

/// <summary>A test-only Provider-owned entity: no real one exists before Epic 2 (Design Note 1.3-T5, decision 6).</summary>
internal sealed class TestItem : IProviderOwned
{
    // Used by EF Core to materialize rows.
    private TestItem()
    {
        Name = string.Empty;
    }

    public Guid Id { get; private set; }

    // Read-only, like a real owned entity: the save guard sets it through the EF entry.
    public Guid ProviderId { get; private set; }

    public string Name { get; set; }

    /// <param name="name">Any text.</param>
    /// <param name="providerId">Empty (the default) lets the save guard set the current Provider.</param>
    /// <param name="id">A given id, e.g. for a detached stub of an existing row; a new one by default.</param>
    public static TestItem Create(string name, Guid providerId = default, Guid? id = null) =>
        new() { Id = id ?? Guid.NewGuid(), Name = name, ProviderId = providerId };
}

/// <summary>
/// A test-only context isolated exactly like <see cref="AppDbContext"/>: the same filter setup
/// (<see cref="ProviderIsolation"/>) and the same save guard (<see cref="ProviderIsolationSaveChangesInterceptor"/>),
/// on a model with <see cref="TestItem"/> only.
/// </summary>
internal sealed class IsolationTestDbContext(DbContextOptions<IsolationTestDbContext> options, Guid? currentProviderId)
    : DbContext(options), IProviderIsolatedContext
{
    public DbSet<TestItem> TestItems => Set<TestItem>();

    public Guid? CurrentProviderId => currentProviderId;

    /// <summary>A context made by hand (no DI), on the isolation test database.</summary>
    public static async Task<IsolationTestDbContext> CreateAsync(Guid? currentProviderId) =>
        Create(await IsolationTestDatabase.GetConnectionStringAsync(), currentProviderId);

    public static IsolationTestDbContext Create(string connectionString, Guid? currentProviderId)
    {
        var options = new DbContextOptionsBuilder<IsolationTestDbContext>()
            .UseSqlServer(connectionString)
            .Options;
        return new IsolationTestDbContext(options, currentProviderId);
    }

    protected override void OnConfiguring(DbContextOptionsBuilder optionsBuilder) =>
        optionsBuilder.AddInterceptors(ProviderIsolationSaveChangesInterceptor.Instance);

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<TestItem>(item =>
        {
            item.ToTable("TestItems");
            item.Property(i => i.Name).HasMaxLength(100);
            item.HasIndex(i => i.ProviderId);
        });

        ProviderIsolation.ApplyOwnedFilters(modelBuilder, this);
    }
}

/// <summary>
/// The database of <see cref="IsolationTestDbContext"/>: its own database in the test SQL Server container
/// (<see cref="SqlServerTestDatabase"/>), created once per run with <c>EnsureCreatedAsync</c> (it has no migrations).
/// </summary>
internal static class IsolationTestDatabase
{
    private const string DatabaseName = "serviceprovider_isolation_tests";

    private static readonly Lazy<Task<string>> ConnectionString = new(CreateAsync);

    public static Task<string> GetConnectionStringAsync() => ConnectionString.Value;

    private static async Task<string> CreateAsync()
    {
        var connectionString = new SqlConnectionStringBuilder(await SqlServerTestDatabase.GetConnectionStringAsync())
        {
            InitialCatalog = DatabaseName,
        }.ConnectionString;

        await using (var dbContext = IsolationTestDbContext.Create(connectionString, currentProviderId: null))
        {
            await dbContext.Database.EnsureCreatedAsync();
        }

        return connectionString;
    }
}