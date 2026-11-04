namespace ServiceProvider.Infrastructure.Tests;

/// <summary>
/// A test that needs a migrated SQL Server database. Skipped unless <c>TEST_CONNECTION_STRING</c> is set,
/// for example after <c>docker compose up migrator</c> (see src/server/README.md). Same as in Api.Tests.
/// </summary>
internal sealed class RequiresDatabaseFactAttribute : FactAttribute
{
    public const string EnvironmentVariable = "TEST_CONNECTION_STRING";

    public RequiresDatabaseFactAttribute()
    {
        if (ConnectionString is null)
        {
            Skip = $"Set {EnvironmentVariable} to a migrated SQL Server database to run this test.";
        }
    }

    public static string? ConnectionString => Environment.GetEnvironmentVariable(EnvironmentVariable);
}