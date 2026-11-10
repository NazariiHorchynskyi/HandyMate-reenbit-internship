using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

using ServiceProvider.Application.Auth;
using ServiceProvider.Domain.Providers;
using ServiceProvider.Infrastructure.Persistence;

namespace ServiceProvider.Infrastructure.Tests.Identity;

/// <summary>Credential checks against a real database (opt-in with <c>TEST_CONNECTION_STRING</c>).</summary>
public sealed class AccountServiceTests
{
    private const string Password = "Password1";

    [RequiresDatabaseFact]
    public async Task Right_password_returns_the_user_and_provider()
    {
        await using var account = await TestAccount.CreateAsync();

        var found = await account.Service.FindByCredentialsAsync(account.Email, Password, CancellationToken.None);

        Assert.Equal(new AccountIds(account.Provider.UserId, account.Provider.Id), found);
    }

    [RequiresDatabaseFact]
    public async Task Email_is_case_insensitive()
    {
        await using var account = await TestAccount.CreateAsync();

        var found = await account.Service.FindByCredentialsAsync(account.Email.ToUpperInvariant(), Password, CancellationToken.None);

        Assert.NotNull(found);
    }

    [RequiresDatabaseFact]
    public async Task Wrong_password_returns_null()
    {
        await using var account = await TestAccount.CreateAsync();

        var found = await account.Service.FindByCredentialsAsync(account.Email, "Password2", CancellationToken.None);

        Assert.Null(found);
    }

    [RequiresDatabaseFact]
    public async Task Unknown_email_returns_null()
    {
        await using var account = await TestAccount.CreateAsync();

        var found = await account.Service.FindByCredentialsAsync($"unknown-{Guid.NewGuid():N}@example.com", Password, CancellationToken.None);

        Assert.Null(found);
    }

    [RequiresDatabaseFact]
    public async Task FindProviderId_returns_the_provider_or_null()
    {
        await using var account = await TestAccount.CreateAsync();

        Assert.Equal(account.Provider.Id, await account.Service.FindProviderIdAsync(account.Provider.UserId, CancellationToken.None));
        Assert.Null(await account.Service.FindProviderIdAsync(Guid.NewGuid(), CancellationToken.None));
    }

    [RequiresDatabaseFact]
    public async Task FindEmail_returns_the_email_and_the_confirmed_flag_or_null()
    {
        await using var account = await TestAccount.CreateAsync();

        var before = await account.Service.FindEmailAsync(account.Provider.UserId, CancellationToken.None);
        await account.ConfirmEmailAsync();
        var after = await account.Service.FindEmailAsync(account.Provider.UserId, CancellationToken.None);

        Assert.Equal(new AccountEmail(account.Email, EmailConfirmed: false), before);
        Assert.Equal(new AccountEmail(account.Email, EmailConfirmed: true), after);
        Assert.Null(await account.Service.FindEmailAsync(Guid.NewGuid(), CancellationToken.None));
    }

    /// <summary>An account created through sign-up's own code path; deleted afterwards (cascade deletes the Provider).</summary>
    private sealed class TestAccount : IAsyncDisposable
    {
        private readonly Microsoft.Extensions.DependencyInjection.ServiceProvider _services;
        private readonly IServiceScope _scope;

        private TestAccount(Microsoft.Extensions.DependencyInjection.ServiceProvider services, string email, Provider provider)
        {
            _services = services;
            _scope = services.CreateScope();
            Email = email;
            Provider = provider;
        }

        public string Email { get; }

        public Provider Provider { get; }

        public IAccountService Service => _scope.ServiceProvider.GetRequiredService<IAccountService>();

        public static async Task<TestAccount> CreateAsync()
        {
            var services = InfrastructureServices.Build(new Dictionary<string, string?>
            {
                ["ConnectionStrings:Default"] = RequiresDatabaseFactAttribute.ConnectionString,
            });
            var email = $"account-service-{Guid.NewGuid():N}@example.com";
            var provider = Provider.Create(Guid.NewGuid(), DateTimeOffset.UtcNow, "America/Chicago");

            using (var scope = services.CreateScope())
            {
                var result = await scope.ServiceProvider.GetRequiredService<IAccountService>()
                    .CreateAsync(email, Password, provider, CancellationToken.None);
                Assert.Equal(CreateAccountResult.Created, result);
            }

            return new TestAccount(services, email, provider);
        }

        public async Task ConfirmEmailAsync()
        {
            var db = _scope.ServiceProvider.GetRequiredService<AppDbContext>();
            await db.Users.Where(u => u.Id == Provider.UserId).ExecuteUpdateAsync(setters => setters.SetProperty(u => u.EmailConfirmed, true));
        }

        public async ValueTask DisposeAsync()
        {
            var db = _scope.ServiceProvider.GetRequiredService<AppDbContext>();
            await db.Users.Where(u => u.Id == Provider.UserId).ExecuteDeleteAsync();
            _scope.Dispose();
            await _services.DisposeAsync();
        }
    }
}