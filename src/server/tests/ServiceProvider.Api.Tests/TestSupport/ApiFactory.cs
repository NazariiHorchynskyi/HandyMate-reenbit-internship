using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

using ServiceProvider.Application.Auth.Sessions;
using ServiceProvider.Application.Email;
using ServiceProvider.Application.Providers;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Api.Tests.TestSupport;

/// <summary>
/// Hosts the API in memory. The database connection string points at a closed port, so database calls fail fast.
/// Email settings are valid (they are checked on start): SMTP in Development, ACS with a made-up connection string elsewhere.
/// The storage settings are valid too (Azurite's development account, never called) and the file storage is an in-memory
/// <see cref="FakeFileStorage"/>, so a test never reaches Azure.
/// Without a <paramref name="connectionString"/> every session counts as active (<see cref="ActiveSessionStore"/>), so a
/// token made by the test is accepted; with one the real check runs.
/// </summary>
/// <param name="settings">Extra configuration values for one test, e.g. a lower rate limit or another email provider.</param>
/// <param name="emailSender">
/// Replaces the real email sender, to record or fail sends. Without one the emails are recorded and dropped:
/// sign-up sends a confirmation email, and a test must never reach a real mail server.
/// </param>
/// <param name="configureServices">Service changes for one test, applied after the API's own registrations (a plain <c>AddSingleton</c> of <see cref="IFileStorage"/> replaces the fake).</param>
internal sealed class ApiFactory(
    string environment = "Production",
    string? connectionString = null,
    IReadOnlyDictionary<string, string?>? settings = null,
    IEmailSender? emailSender = null,
    Action<IServiceCollection>? configureServices = null)
    : WebApplicationFactory<Program>
{
    public const string TestSigningKey = "test-only-jwt-signing-key-at-least-32-bytes";

    public const string UnreachableConnectionString = "Server=127.0.0.1,1;Database=none;User Id=none;Password=none;Encrypt=False;Connect Timeout=1";

    /// <summary>The file storage the API uses unless a test replaces it: blobs in memory, links that start with <see cref="FakeFileStorage.LinkPrefix"/>.</summary>
    public FakeFileStorage FileStorage { get; } = new();

    public const string FakeAcsConnectionString = "endpoint=https://test.communication.azure.com/;accesskey=dGVzdA==";

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment(environment);
        builder.ConfigureAppConfiguration((_, configuration) =>
        {
            configuration.AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["ConnectionStrings:Default"] = connectionString ?? UnreachableConnectionString,
                // Test-only key (at least 32 bytes); the API does not start without one.
                ["Jwt:SigningKey"] = TestSigningKey,
                // Where links in emails point to; the API does not start without it.
                ["Client:BaseUrl"] = "https://app.example.com",
                // Valid storage settings (checked on start); the real client is never used, see FileStorage.
                ["Storage:ConnectionString"] = "UseDevelopmentStorage=true",
            });
            configuration.AddInMemoryCollection(DefaultEmailSettings(environment));
            configuration.AddInMemoryCollection(settings ?? new Dictionary<string, string?>());
        });

        var sender = emailSender ?? new RecordingEmailSender();
        builder.ConfigureTestServices(services =>
        {
            services.AddSingleton(sender);
            services.AddSingleton<IFileStorage>(FileStorage);
            if (connectionString is null)
            {
                services.AddScoped<IRefreshTokenStore, ActiveSessionStore>();
            }
        });

        if (configureServices is not null)
        {
            builder.ConfigureTestServices(configureServices);
        }
    }

    private static Dictionary<string, string?> DefaultEmailSettings(string environment)
    {
        var settings = new Dictionary<string, string?>
        {
            ["Email:FromAddress"] = "noreply@example.com",
            ["Email:SenderName"] = "Service Provider",
            // Off: the Api tests share one database, and another test's worker would send this test's answer emails
            // (Design Note 4.10-T1). The test of that email turns it on.
            ["AnswerEmail:Enabled"] = "false",
        };

        if (string.Equals(environment, "Development", StringComparison.Ordinal))
        {
            settings["Email:Provider"] = "Smtp";
            settings["Email:SmtpHost"] = "127.0.0.1";
            settings["Email:SmtpPort"] = "1";
        }
        else
        {
            settings["Email:Provider"] = "AzureCommunicationServices";
            settings["Email:AcsConnectionString"] = FakeAcsConnectionString;
        }

        return settings;
    }
}