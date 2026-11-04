using System.Globalization;

namespace ServiceProvider.Infrastructure.Persistence;

/// <summary>Reads the creation time out of an EF Core migration id. The id format is a persistence detail, so only Infrastructure parses it.</summary>
internal static class MigrationTimestamp
{
    // EF Core migration ids look like 20261103122928_InitialCreate: a yyyyMMddHHmmss timestamp, then the name.
    private const string Format = "yyyyMMddHHmmss";

    public static DateTimeOffset? Parse(string? migrationId)
    {
        var timestamp = migrationId?.Split('_', 2)[0];
        return DateTimeOffset.TryParseExact(timestamp, Format, CultureInfo.InvariantCulture, DateTimeStyles.AssumeUniversal, out var parsed)
            ? parsed
            : null;
    }
}