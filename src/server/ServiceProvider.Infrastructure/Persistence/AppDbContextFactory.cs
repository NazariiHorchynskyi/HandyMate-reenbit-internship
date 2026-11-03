using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

namespace ServiceProvider.Infrastructure.Persistence;

/// <summary>
/// Creates <see cref="AppDbContext"/> for design-time tools (dotnet ef migrations add, migrations bundle)
/// without building the Api project. Never used by the running application.
/// </summary>
/// <remarks>
/// Contains no credentials. The connection string comes from the ConnectionStrings__Default environment
/// variable, or falls back to a password-less local placeholder: adding a migration does not connect to a database.
/// The migration bundle always receives the real connection string at run time via --connection.
/// </remarks>
public sealed class AppDbContextFactory : IDesignTimeDbContextFactory<AppDbContext>
{
    private const string ConnectionStringVariable = "ConnectionStrings__Default";
    private const string PlaceholderConnectionString = "Host=localhost;Port=5432;Database=serviceprovider;Username=serviceprovider";

    public AppDbContext CreateDbContext(string[] args)
    {
        var connectionString = Environment.GetEnvironmentVariable(ConnectionStringVariable);
        if (string.IsNullOrWhiteSpace(connectionString))
        {
            connectionString = PlaceholderConnectionString;
        }

        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseNpgsql(connectionString)
            .Options;

        return new AppDbContext(options);
    }
}
