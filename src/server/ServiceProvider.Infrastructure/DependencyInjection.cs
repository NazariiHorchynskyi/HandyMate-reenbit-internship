using System.Reflection;

using Azure.Communication.Email;
using Azure.Identity;

using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Options;

using ServiceProvider.Application.AnswerEmails;
using ServiceProvider.Application.Auth;
using ServiceProvider.Application.Auth.PasswordReset;
using ServiceProvider.Application.Auth.Sessions;
using ServiceProvider.Application.CatalogItems;
using ServiceProvider.Application.Customers;
using ServiceProvider.Application.Customers.GetCustomer;
using ServiceProvider.Application.Customers.ListCustomers;
using ServiceProvider.Application.Email;
using ServiceProvider.Application.Estimates;
using ServiceProvider.Application.Estimates.ListEstimates;
using ServiceProvider.Application.Estimates.PublicEstimates;
using ServiceProvider.Application.Home.GetHome;
using ServiceProvider.Application.Invoices;
using ServiceProvider.Application.Invoices.ListInvoices;
using ServiceProvider.Application.Invoices.PublicInvoices;
using ServiceProvider.Application.Jobs;
using ServiceProvider.Application.Jobs.ListJobs;
using ServiceProvider.Application.Jobs.ListVisitsOnDate;
using ServiceProvider.Application.Notifications;
using ServiceProvider.Application.Persistence;
using ServiceProvider.Application.Providers;
using ServiceProvider.Application.Providers.GetProvider;
using ServiceProvider.Application.Status;
using ServiceProvider.Infrastructure.Auth;
using ServiceProvider.Infrastructure.Client;
using ServiceProvider.Infrastructure.DataProtection;
using ServiceProvider.Infrastructure.Email;
using ServiceProvider.Infrastructure.Health;
using ServiceProvider.Infrastructure.Identity;
using ServiceProvider.Infrastructure.Persistence;
using ServiceProvider.Infrastructure.Storage;

namespace ServiceProvider.Infrastructure;

public static class DependencyInjection
{
    private const string ConnectionStringName = "Default";

    private const string PasswordResetSectionName = "PasswordReset";

    // The entry assembly of dotnet-getdocument, which runs the app at build time to write openapi.json.
    private static bool IsBuildTimeDocumentGeneration =>
        Assembly.GetEntryAssembly()?.GetName().Name == "GetDocument.Insider";

    /// <summary>Registers persistence, email and other external-service implementations of Application ports.</summary>
    public static IServiceCollection AddInfrastructure(this IServiceCollection services, IConfiguration configuration)
    {
        ArgumentNullException.ThrowIfNull(services);
        ArgumentNullException.ThrowIfNull(configuration);

        // The connection string is read when the first DbContext is created, not at startup,
        // so the API still starts without a database (it fails on the first database call instead).
        // Migrations are applied only by the migrator service, never here or in Program.cs.
        services.AddDbContext<AppDbContext>(options => options.UseSqlServer(
            configuration.GetConnectionString(ConnectionStringName)
            ?? throw new InvalidOperationException(
                $"Connection string '{ConnectionStringName}' is not configured. Set ConnectionStrings__{ConnectionStringName}.")));
        services.AddScoped<IDatabaseStatus, DatabaseStatus>();

        // Fails closed: outside a request nobody is signed in, so Provider-scoped reads find nothing.
        // The Api replaces it with the Provider from the access token.
        services.TryAddSingleton<ICurrentProvider>(NoCurrentProvider.Instance);
        services.AddScoped<IProviderReader, ProviderReader>();
        services.AddScoped<IProviderRepository, ProviderRepository>();
        services.AddScoped<ICustomerReader, CustomerReader>();
        services.AddScoped<ICustomerListReader, CustomerListReader>();
        services.AddScoped<ICustomerRepository, CustomerRepository>();
        services.AddScoped<ICatalogItemRepository, CatalogItemRepository>();
        services.AddScoped<IJobRepository, JobRepository>();
        services.AddScoped<IEstimateRepository, EstimateRepository>();
        services.AddScoped<IInvoiceRepository, InvoiceRepository>();
        services.AddScoped<IEstimateReader, EstimateReader>();
        services.AddScoped<IEstimateListReader, EstimateListReader>();
        services.AddScoped<IPublicEstimateReader, PublicEstimateReader>();
        services.AddScoped<IPublicInvoiceReader, PublicInvoiceReader>();
        services.AddScoped<IPublicEstimateRepository, PublicEstimateRepository>();
        services.AddScoped<IPublicInvoiceRepository, PublicInvoiceRepository>();
        services.AddScoped<IInvoiceReader, InvoiceReader>();
        services.AddScoped<IInvoiceListReader, InvoiceListReader>();
        services.AddScoped<IVisitListReader, VisitListReader>();
        services.AddScoped<IJobListReader, JobListReader>();
        services.AddScoped<IHomeReader, HomeReader>();
        services.AddScoped<INotificationReader, NotificationReader>();
        services.AddScoped<INotificationRepository, NotificationRepository>();
        services.AddHealthChecks()
            .AddCheck<DatabaseReadyHealthCheck>(DatabaseReadyHealthCheck.Name, tags: [HealthCheckTags.Ready]);

        // Users only (UserManager, password hashing and validation); no cookies or roles: the API issues JWTs.
        services
            .AddIdentityCore<ApplicationUser>(IdentityOptionsSetup.Configure)
            .AddEntityFrameworkStores<AppDbContext>()
            .AddTokenProvider<EmailConfirmationTokenProvider>(EmailConfirmationTokenProvider.ProviderName)
            .AddTokenProvider<PasswordResetTokenProvider>(PasswordResetTokenProvider.ProviderName);
        services.AddDataProtectionKeys(configuration, IsBuildTimeDocumentGeneration);
        services.AddScoped<IAccountService, AccountService>();
        services.AddScoped<IEmailConfirmationService, EmailConfirmationService>();
        services.AddScoped<IRefreshTokenStore, RefreshTokenStore>();
        services.AddScoped<IUnitOfWork, UnitOfWork>();

        // Validated when the host starts: a missing or short signing key stops the API instead of failing later.
        // Not during build-time openapi.json generation: it starts the host without secrets and issues no tokens
        // (the key is still validated on first use).
        var jwtOptions = services.AddOptions<JwtSettings>()
            .Bind(configuration.GetSection(JwtSettings.SectionName));
        if (!IsBuildTimeDocumentGeneration)
        {
            jwtOptions.ValidateOnStart();
        }

        services.AddSingleton<IValidateOptions<JwtSettings>, JwtSettingsValidator>();
        services.AddSingleton<ITokenService, JwtTokenService>();

        // The real clock; tests replace it to control "now".
        services.TryAddSingleton(TimeProvider.System);

        AddEmail(services, configuration);
        AddClient(services, configuration);
        AddStorage(services, configuration);

        return services;
    }

    private static void AddStorage(IServiceCollection services, IConfiguration configuration)
    {
        services.AddSingleton<IValidateOptions<StorageOptions>, StorageOptionsValidator>();
        var storageOptions = services.AddOptions<StorageOptions>()
            .Bind(configuration.GetSection(StorageOptions.SectionName));

        // Not during build-time openapi.json generation (no appsettings there, see AddEmail); validated on first use.
        if (!IsBuildTimeDocumentGeneration)
        {
            storageOptions.ValidateOnStart();
        }

        // One client for all requests: it holds the user delegation key, which is renewed only now and then.
        services.AddSingleton<IFileStorage, BlobFileStorage>();
    }

    private static void AddClient(IServiceCollection services, IConfiguration configuration)
    {
        services.AddSingleton<IValidateOptions<ClientOptions>, ClientOptionsValidator>();
        var clientOptions = services.AddOptions<ClientOptions>()
            .Bind(configuration.GetSection(ClientOptions.SectionName));

        // Not during build-time openapi.json generation (no appsettings there, see AddEmail); validated on first use.
        if (!IsBuildTimeDocumentGeneration)
        {
            clientOptions.ValidateOnStart();
        }

        services.AddSingleton<ClientLinkBuilder>();
        services.AddSingleton<IClientLinkBuilder>(provider => provider.GetRequiredService<ClientLinkBuilder>());
        services.AddSingleton<IEstimateLinkBuilder>(provider => provider.GetRequiredService<ClientLinkBuilder>());
        services.AddSingleton<IInvoiceLinkBuilder>(provider => provider.GetRequiredService<ClientLinkBuilder>());
        services.AddSingleton<IJobLinkBuilder>(provider => provider.GetRequiredService<ClientLinkBuilder>());

        // One email per address per interval. A singleton: the slots are kept in memory, shared by all requests.
        services.AddOptions<ResendThrottleOptions>()
            .Bind(configuration.GetSection(ResendThrottleOptions.SectionName))
            .Validate(options => options.ResendInterval > TimeSpan.Zero,
                $"{ResendThrottleOptions.SectionName}__{nameof(ResendThrottleOptions.ResendInterval)} must be greater than zero.")
            .ValidateOnStart();
        services.AddSingleton<IResendThrottle, InMemoryResendThrottle>();

        // The same class for reset emails, with its own slots and interval (PasswordReset:ResendInterval, default 60 seconds).
        // Keyed, so the confirmation email keeps the unkeyed one and neither kind of email holds back the other.
        services.AddOptions<ResendThrottleOptions>(RequestPasswordResetCommandHandler.ThrottleKey)
            .Bind(configuration.GetSection(PasswordResetSectionName))
            .Validate(options => options.ResendInterval > TimeSpan.Zero,
                $"{PasswordResetSectionName}__{nameof(ResendThrottleOptions.ResendInterval)} must be greater than zero.")
            .ValidateOnStart();
        services.AddKeyedSingleton<IResendThrottle>(RequestPasswordResetCommandHandler.ThrottleKey, (provider, key) =>
            new InMemoryResendThrottle(
                provider.GetRequiredService<TimeProvider>(),
                Options.Create(provider.GetRequiredService<IOptionsMonitor<ResendThrottleOptions>>().Get((string)key!))));
    }

    // Connection string locally; in Azure the endpoint and the managed identity (AZURE_CLIENT_ID). The validator checked the endpoint.
    private static EmailClient CreateAcsClient(EmailOptions options) =>
        string.IsNullOrWhiteSpace(options.AcsConnectionString)
            ? new EmailClient(new Uri(options.AcsEndpoint!), new DefaultAzureCredential())
            : new EmailClient(options.AcsConnectionString);

    private static void AddEmail(IServiceCollection services, IConfiguration configuration)
    {
        services.AddSingleton<IValidateOptions<EmailOptions>, EmailOptionsValidator>();
        var emailOptions = services.AddOptions<EmailOptions>()
            .Bind(configuration.GetSection(EmailOptions.SectionName));

        // The build writes openapi.json by starting the app (as GetDocument.Insider) in Production without appsettings,
        // where this check would fail the build. The settings are still validated on first use.
        if (!IsBuildTimeDocumentGeneration)
        {
            emailOptions.ValidateOnStart();
        }

        // Reset emails are sent off the request path (Design Note 1.4-T1, decision 6): the handler queues, the worker sends.
        services.AddSingleton<PasswordResetEmailQueue>();
        services.AddSingleton<IPasswordResetEmailQueue>(provider => provider.GetRequiredService<PasswordResetEmailQueue>());

        // The email to the Provider when the Customer answers (Design Note 4.10-T1): the answer events are the outbox, a worker
        // polls them. AnswerEmail:PollInterval (default 10 seconds); AnswerEmail:Enabled turns it off in tests.
        services.AddOptions<AnswerEmailOptions>()
            .Bind(configuration.GetSection(AnswerEmailOptions.SectionName))
            .Validate(options => options.PollInterval > TimeSpan.Zero,
                $"{AnswerEmailOptions.SectionName}__{nameof(AnswerEmailOptions.PollInterval)} must be greater than zero.")
            .ValidateOnStart();
        services.AddScoped<IAnswerEmailOutbox, EstimateAnswerEmailOutbox>();
        services.AddScoped<IAnswerEmailOutbox, InvoiceAnswerEmailOutbox>();

        // Not during build-time openapi.json generation: it starts the host without email settings (see above), and the
        // workers need the sender. Nothing is queued there, and no database to poll.
        if (!IsBuildTimeDocumentGeneration)
        {
            services.AddHostedService<PasswordResetEmailWorker>();
            services.AddHostedService<AnswerEmailWorker>();
        }

        services.AddSingleton<IEmailSender>(provider =>
        {
            var options = provider.GetRequiredService<IOptions<EmailOptions>>();
            return options.Value.Provider switch
            {
                EmailProvider.Smtp => ActivatorUtilities.CreateInstance<SmtpEmailSender>(provider),
                EmailProvider.AzureCommunicationServices => ActivatorUtilities.CreateInstance<AcsEmailSender>(
                    provider, CreateAcsClient(options.Value)),
                _ => throw new InvalidOperationException($"Unknown email provider '{options.Value.Provider}'."),
            };
        });
    }
}