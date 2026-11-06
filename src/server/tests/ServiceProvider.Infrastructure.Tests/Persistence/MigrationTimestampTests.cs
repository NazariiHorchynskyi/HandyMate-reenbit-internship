using ServiceProvider.Infrastructure.Persistence;

namespace ServiceProvider.Infrastructure.Tests.Persistence;

public sealed class MigrationTimestampTests
{
    [Theory]
    [InlineData("20261103122928_InitialCreate", 2026, 11, 3, 12, 29, 28)]
    [InlineData("20240229000000_Leap_Day_Name", 2024, 2, 29, 0, 0, 0)]
    public void Reads_the_creation_time_from_the_migration_id(string migrationId, int year, int month, int day, int hour, int minute, int second)
    {
        var parsed = MigrationTimestamp.Parse(migrationId);

        Assert.Equal(new DateTimeOffset(year, month, day, hour, minute, second, TimeSpan.Zero), parsed);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("InitialCreate")]
    [InlineData("20261301000000_BadMonth")]
    public void Returns_null_for_a_missing_or_unreadable_id(string? migrationId)
    {
        Assert.Null(MigrationTimestamp.Parse(migrationId));
    }
}