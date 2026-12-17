using DotNet.Testcontainers.Builders;

using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

using ServiceProvider.Infrastructure.Persistence;

using Testcontainers.MsSql;

namespace ServiceProvider.Tests.Shared;

/// <summary>
/// The SQL Server database for every database test: one container per test project (assembly), started by the
/// first test that asks for it and migrated once with the real migrations. Linked into Api.Tests and
/// Infrastructure.Tests from src/server/tests/Shared.
/// </summary>
/// <remarks>
/// Tests share the database and run in parallel, so each test creates its own unique data. xUnit 2 has no
/// assembly fixture, hence the static lazy start. The container is removed after the run by the Testcontainers
/// resource reaper (Ryuk). Without Docker each of these tests fails with <see cref="DockerRequiredMessage"/>.
/// </remarks>
internal static class SqlServerTestDatabase
{
    /// <summary>
    /// The same image as the sqlserver service in docker-compose.yml. The "dotnet" job of .github/workflows/ci-cd.yml pulls
    /// this image at its start: change the tag there too.
    /// </summary>
    public const string Image = "mcr.microsoft.com/mssql/server:2022-latest";

    public const string DockerRequiredMessage = "Database tests need Docker: start Docker Desktop.";

    private const string DatabaseName = "serviceprovider_tests";

    // ExecutionAndPublication (the default): tests asking at the same moment share one start.
    private static readonly Lazy<Task<Started>> Container = new(StartAsync);

    /// <summary>Connection string to the migrated test database; starts the container on the first call.</summary>
    public static async Task<string> GetConnectionStringAsync() => (await Container.Value).Migrated;

    /// <summary>
    /// Connection string to a database of its own that does not exist yet (the container is shared, the database is
    /// not), for a test that applies the migrations itself. The database is removed with the container.
    /// </summary>
    public static async Task<string> GetNewDatabaseConnectionStringAsync() =>
        new SqlConnectionStringBuilder((await Container.Value).Server)
        {
            InitialCatalog = $"serviceprovider_tests_{Guid.NewGuid():N}",
        }.ConnectionString;

    /// <summary>
    /// Connection string to a database of its own with the real migrations applied (the container is shared, the database
    /// is not), for a test whose background work would otherwise reach the rows of the tests that share the migrated database.
    /// The database is removed with the container.
    /// </summary>
    public static async Task<string> GetOwnMigratedDatabaseConnectionStringAsync()
    {
        var connectionString = await GetNewDatabaseConnectionStringAsync();
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseSqlServer(connectionString)
            .Options;
        await using var dbContext = new AppDbContext(options, NoCurrentProvider.Instance);
        await dbContext.Database.MigrateAsync();
        return connectionString;
    }

    private sealed record Started(string Server, string Migrated);

    private static async Task<Started> StartAsync()
    {
        MsSqlContainer container;
        try
        {
            container = new MsSqlBuilder(Image).Build();
            await container.StartAsync();
        }
        catch (DockerUnavailableException exception)
        {
            throw new InvalidOperationException(DockerRequiredMessage, exception);
        }

        // A database of its own, not master; MigrateAsync creates it.
        var connectionString = new SqlConnectionStringBuilder(container.GetConnectionString())
        {
            InitialCatalog = DatabaseName,
        }.ConnectionString;

        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseSqlServer(connectionString)
            .Options;
        await using (var dbContext = new AppDbContext(options, NoCurrentProvider.Instance))
        {
            await dbContext.Database.MigrateAsync();
        }

        return new Started(container.GetConnectionString(), connectionString);
    }
}