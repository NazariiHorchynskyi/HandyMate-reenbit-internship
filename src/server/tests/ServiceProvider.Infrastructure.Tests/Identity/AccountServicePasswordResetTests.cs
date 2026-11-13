using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

using ServiceProvider.Application.Auth;
using ServiceProvider.Domain.Providers;
using ServiceProvider.Infrastructure.Persistence;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Infrastructure.Tests.Identity;

/// <summary>
/// The password reset methods of <see cref="IAccountService"/> (Story 1.4) against the test SQL Server container
/// (<see cref="SqlServerTestDatabase"/>).
/// </summary>
public sealed class AccountServicePasswordResetTests
{
    private const string Password = "Password1";
    private const string NewPassword = "NewPassword2";

    [Fact]
    public async Task Known_email_gets_a_token_for_its_user_that_is_valid()
    {
        await using var account = await TestAccount.CreateAsync();

        var token = await account.Service().CreatePasswordResetTokenAsync(account.Email.ToUpperInvariant(), CancellationToken.None);

        Assert.NotNull(token);
        Assert.Equal(account.UserId, token.UserId);
        Assert.True(await account.Service().IsPasswordResetTokenValidAsync(account.UserId, token.Token, CancellationToken.None));
    }

    [Fact]
    public async Task Unknown_email_gets_no_token()
    {
        await using var account = await TestAccount.CreateAsync();

        var token = await account.Service().CreatePasswordResetTokenAsync($"unknown-{Guid.NewGuid():N}@example.com", CancellationToken.None);

        Assert.Null(token);
    }

    [Fact]
    public async Task Asking_again_does_not_cancel_the_earlier_link()
    {
        // Design Note 1.4-T1, decision 2: every unused link works until one is used or it is 60 minutes old.
        await using var account = await TestAccount.CreateAsync();
        var first = await account.CreateTokenAsync();
        await account.CreateTokenAsync();

        Assert.True(await account.Service().IsPasswordResetTokenValidAsync(account.UserId, first, CancellationToken.None));
    }

    [Fact]
    public async Task Reset_changes_the_password_and_confirms_the_email()
    {
        await using var account = await TestAccount.CreateAsync();
        var token = await account.CreateTokenAsync();

        var result = await account.Service().ResetPasswordAsync(account.UserId, token, NewPassword, CancellationToken.None);

        Assert.Equal(ResetPasswordResult.Reset, result);
        Assert.Equal(CredentialsOutcome.WrongPassword, (await account.Service().FindByCredentialsAsync(account.Email, Password, CancellationToken.None)).Outcome);
        Assert.Equal(CredentialsOutcome.Found, (await account.Service().FindByCredentialsAsync(account.Email, NewPassword, CancellationToken.None)).Outcome);
        Assert.True((await account.Service().FindEmailAsync(account.UserId, CancellationToken.None))!.EmailConfirmed);
    }

    [Fact]
    public async Task Used_link_and_every_older_link_stop_working_after_a_reset()
    {
        await using var account = await TestAccount.CreateAsync();
        var older = await account.CreateTokenAsync();
        var used = await account.CreateTokenAsync();
        Assert.Equal(ResetPasswordResult.Reset, await account.Service().ResetPasswordAsync(account.UserId, used, NewPassword, CancellationToken.None));

        foreach (var token in new[] { used, older })
        {
            Assert.False(await account.Service().IsPasswordResetTokenValidAsync(account.UserId, token, CancellationToken.None));
            Assert.Equal(
                ResetPasswordResult.LinkInvalid,
                await account.Service().ResetPasswordAsync(account.UserId, token, "Another3Password", CancellationToken.None));
        }

        Assert.Equal(CredentialsOutcome.Found, (await account.Service().FindByCredentialsAsync(account.Email, NewPassword, CancellationToken.None)).Outcome);
    }

    [Fact]
    public async Task Changed_token_or_unknown_user_is_link_invalid()
    {
        await using var account = await TestAccount.CreateAsync();
        var token = await account.CreateTokenAsync();
        var changed = token[..20] + (token[20] == 'A' ? 'B' : 'A') + token[21..];

        Assert.False(await account.Service().IsPasswordResetTokenValidAsync(account.UserId, changed, CancellationToken.None));
        Assert.False(await account.Service().IsPasswordResetTokenValidAsync(Guid.NewGuid(), token, CancellationToken.None));
        Assert.Equal(ResetPasswordResult.LinkInvalid, await account.Service().ResetPasswordAsync(account.UserId, changed, NewPassword, CancellationToken.None));
        Assert.Equal(ResetPasswordResult.LinkInvalid, await account.Service().ResetPasswordAsync(Guid.NewGuid(), token, NewPassword, CancellationToken.None));
        Assert.Equal(CredentialsOutcome.Found, (await account.Service().FindByCredentialsAsync(account.Email, Password, CancellationToken.None)).Outcome);
    }

    [Fact]
    public async Task Password_Identity_rejects_is_password_rejected_and_nothing_is_saved()
    {
        await using var account = await TestAccount.CreateAsync();
        var token = await account.CreateTokenAsync();

        var result = await account.Service().ResetPasswordAsync(account.UserId, token, "short", CancellationToken.None);

        Assert.Equal(ResetPasswordResult.PasswordRejected, result);
        // The link still works and the email is still unconfirmed.
        Assert.True(await account.Service().IsPasswordResetTokenValidAsync(account.UserId, token, CancellationToken.None));
        Assert.False((await account.Service().FindEmailAsync(account.UserId, CancellationToken.None))!.EmailConfirmed);
    }

    [Fact]
    public async Task Two_parallel_resets_with_one_link_let_only_one_win()
    {
        await using var account = await TestAccount.CreateAsync();
        var token = await account.CreateTokenAsync();

        // Each in its own scope (its own DbContext), as two requests are; each in a transaction, as the handler runs it.
        var results = await Task.WhenAll(
            account.ResetInTransactionAsync(token, "FirstPassword1"),
            account.ResetInTransactionAsync(token, "SecondPassword2"));

        Assert.Single(results, ResetPasswordResult.Reset);
        Assert.Single(results, ResetPasswordResult.LinkInvalid);
    }

    /// <summary>An account created through sign-up's own code path; deleted afterwards (cascade deletes the Provider).</summary>
    private sealed class TestAccount : IAsyncDisposable
    {
        private readonly Microsoft.Extensions.DependencyInjection.ServiceProvider _services;
        private readonly List<IServiceScope> _scopes = [];

        private TestAccount(Microsoft.Extensions.DependencyInjection.ServiceProvider services, string email, Guid userId)
        {
            _services = services;
            Email = email;
            UserId = userId;
        }

        public string Email { get; }

        public Guid UserId { get; }

        public static async Task<TestAccount> CreateAsync()
        {
            var services = InfrastructureServices.Build(new Dictionary<string, string?>
            {
                ["ConnectionStrings:Default"] = await SqlServerTestDatabase.GetConnectionStringAsync(),
            });
            var email = $"password-reset-{Guid.NewGuid():N}@example.com";
            var provider = Provider.Create(Guid.NewGuid(), DateTimeOffset.UtcNow, "America/Chicago");

            using (var scope = services.CreateScope())
            {
                var result = await scope.ServiceProvider.GetRequiredService<IAccountService>()
                    .CreateAsync(email, Password, provider, CancellationToken.None);
                Assert.Equal(CreateAccountResult.Created, result);
            }

            return new TestAccount(services, email, provider.UserId);
        }

        /// <summary>The account service of a new scope, as each request gets its own.</summary>
        public IAccountService Service() => NewScope().GetRequiredService<IAccountService>();

        public async Task<string> CreateTokenAsync() =>
            (await Service().CreatePasswordResetTokenAsync(Email, CancellationToken.None))!.Token;

        public async Task<ResetPasswordResult> ResetInTransactionAsync(string token, string newPassword)
        {
            var scope = NewScope();
            var unitOfWork = scope.GetRequiredService<Application.Persistence.IUnitOfWork>();
            var service = scope.GetRequiredService<IAccountService>();
            return await unitOfWork.ExecuteInTransactionAsync(
                cancellationToken => service.ResetPasswordAsync(UserId, token, newPassword, cancellationToken),
                CancellationToken.None);
        }

        public async ValueTask DisposeAsync()
        {
            var db = NewScope().GetRequiredService<AppDbContext>();
            await db.Users.Where(u => u.Id == UserId).ExecuteDeleteAsync();
            foreach (var scope in _scopes)
            {
                scope.Dispose();
            }

            await _services.DisposeAsync();
        }

        private IServiceProvider NewScope()
        {
            var scope = _services.CreateScope();
            _scopes.Add(scope);
            return scope.ServiceProvider;
        }
    }
}