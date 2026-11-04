using ServiceProvider.Application.Status;

namespace ServiceProvider.Application.Tests.Status;

public sealed class StatusServiceTests
{
    [Fact]
    public async Task Reports_version_environment_and_last_migration()
    {
        var lastMigration = new DateTimeOffset(2026, 11, 3, 12, 29, 28, TimeSpan.Zero);
        var service = CreateService(lastMigration, version: "1.2.3", environment: "Staging");

        var status = await service.GetAsync(CancellationToken.None);

        Assert.Equal(new StatusResult("1.2.3", "Staging", lastMigration), status);
    }

    [Fact]
    public async Task Last_migration_is_null_for_an_empty_database()
    {
        var service = CreateService(null);

        var status = await service.GetAsync(CancellationToken.None);

        Assert.Null(status.LastMigration);
    }

    private static StatusService CreateService(DateTimeOffset? lastMigration, string version = "1.0.0", string environment = "Production") =>
        new(new FakeDatabaseStatus(lastMigration), new FakeApplicationInfo(version, environment));

    private sealed class FakeDatabaseStatus(DateTimeOffset? lastMigration) : IDatabaseStatus
    {
        public Task<DateTimeOffset?> GetLastMigrationTimestampAsync(CancellationToken cancellationToken) => Task.FromResult(lastMigration);
    }

    private sealed class FakeApplicationInfo(string version, string environmentName) : IApplicationInfo
    {
        public string Version { get; } = version;

        public string EnvironmentName { get; } = environmentName;
    }
}