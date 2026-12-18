using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Identity;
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
/// <param name="useRealPasswordHasher">
/// By default the password hasher runs with one iteration instead of 100,000: it is the real hasher and the real hash format,
/// and a sign-up or sign-in takes about 0 ms instead of 128 ms. A test that checks the stored hash against a default hasher passes <c>true</c>.
/// </param>
/// <remarks>
/// <see cref="Shared"/> and <see cref="SharedWithDatabaseAsync"/> return one host for the whole test run, for a test that needs only the
/// default settings. Its <c>using var factory</c> disposes nothing, so the host stays up for the tests still running. A test that has its own
/// clock, email sender, settings or services, reads <see cref="FileStorage"/>, runs in Development or checks a rate limit builds its own host.
/// </remarks>
internal sealed class ApiFactory(
    string environment = "Production",
    string? connectionString = null,
    IReadOnlyDictionary<string, string?>? settings = null,
    IEmailSender? emailSender = null,
    Action<IServiceCollection>? configureServices = null,
    bool useRealPasswordHasher = false)
    : WebApplicationFactory<Program>
{
    public const string TestSigningKey = "test-only-jwt-signing-key-at-least-32-bytes";

    public const string UnreachableConnectionString = "Server=127.0.0.1,1;Database=none;User Id=none;Password=none;Encrypt=False;Connect Timeout=1";

    /// <summary>The file storage the API uses unless a test replaces it: blobs in memory, links that start with <see cref="FakeFileStorage.LinkPrefix"/>.</summary>
    public FakeFileStorage FileStorage { get; } = new();

    // Every test request has the same rate-limit partition ("unknown": TestServer gives no client IP), so a host that serves many tests
    // must not meet a limit. The rate-limit tests build their own host with the real limits. The Customer hub's open connections per
    // IP share that partition too (Story 6.7); its limit tests build their own host.
    private static readonly Dictionary<string, string?> RaisedRateLimits = new[]
    {
        "RateLimiting:ChangePassword:PermitLimit", "RateLimiting:ConfirmEmail:PermitLimit", "RateLimiting:ForgotPassword:PermitLimit",
        "RateLimiting:LogoUpload:PermitLimit", "RateLimiting:PublicEstimate:PermitLimit", "RateLimiting:ResendConfirmation:PermitLimit",
        "RateLimiting:ResetPassword:PermitLimit", "RateLimiting:SignIn:PermitLimit", "RateLimiting:SignUp:PermitLimit",
        "Realtime:Customer:MaxConnectionsPerIp",
    }.ToDictionary(key => key, _ => (string?)"1000000");

    private static readonly Lazy<ApiFactory> SharedHost = new(() => new ApiFactory(settings: RaisedRateLimits) { isShared = true });

    private static readonly Lazy<Task<ApiFactory>> SharedDatabaseHost = new(CreateSharedDatabaseHostAsync);

    private bool isShared;

    /// <summary>The host for the whole run, without a database (every session counts as active). Disposing it does nothing.</summary>
    public static ApiFactory Shared() => SharedHost.Value;

    /// <summary>The host for the whole run, with the migrated test database. Disposing it does nothing.</summary>
    public static Task<ApiFactory> SharedWithDatabaseAsync() => SharedDatabaseHost.Value;

    private static async Task<ApiFactory> CreateSharedDatabaseHostAsync() =>
        new(connectionString: await SqlServerTestDatabase.GetConnectionStringAsync(), settings: RaisedRateLimits) { isShared = true };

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
            if (!useRealPasswordHasher)
            {
                services.Configure<PasswordHasherOptions>(options => options.IterationCount = 1);
            }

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

    protected override void Dispose(bool disposing)
    {
        if (!isShared)
        {
            base.Dispose(disposing);
        }
    }

    public override ValueTask DisposeAsync() => isShared ? ValueTask.CompletedTask : base.DisposeAsync();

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