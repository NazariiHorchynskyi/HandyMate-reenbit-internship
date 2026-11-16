using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

using ServiceProvider.Application.Auth;
using ServiceProvider.Domain.Providers;
using ServiceProvider.Infrastructure.Identity;
using ServiceProvider.Infrastructure.Persistence;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Infrastructure.Tests.Identity;

/// <summary>
/// <see cref="IAccountService.ChangePasswordAsync"/> (Story 1.9) against the test SQL Server container
/// (<see cref="SqlServerTestDatabase"/>).
/// </summary>
public sealed class AccountServiceChangePasswordTests
{
    private const string Password = "Password1";
    private const string NewPassword = "NewPassword2";

    [Fact]
    public async Task Right_current_password_changes_it_and_the_security_stamp()
    {
        await using var account = await TestAccount.CreateAsync();
        var stampBefore = await account.SecurityStampAsync();

        var result = await account.Service().ChangePasswordAsync(account.UserId, Password, NewPassword, CancellationToken.None);

        Assert.Equal(ChangePasswordResult.Changed, result);
        Assert.Equal(CredentialsOutcome.WrongPassword, (await account.SignInAsync(Password)).Outcome);
        Assert.Equal(CredentialsOutcome.Found, (await account.SignInAsync(NewPassword)).Outcome);
        Assert.NotEqual(stampBefore, await account.SecurityStampAsync());
    }

    [Fact]
    public async Task Change_cancels_an_open_reset_link()
    {
        await using var account = await TestAccount.CreateAsync();
        var token = (await account.Service().CreatePasswordResetTokenAsync(account.Email, CancellationToken.None))!.Token;

        await account.Service().ChangePasswordAsync(account.UserId, Password, NewPassword, CancellationToken.None);

        Assert.False(await account.Service().IsPasswordResetTokenValidAsync(account.UserId, token, CancellationToken.None));
    }

    [Fact]
    public async Task Wrong_current_password_changes_nothing()
    {
        await using var account = await TestAccount.CreateAsync();
        var stampBefore = await account.SecurityStampAsync();

        var result = await account.Service().ChangePasswordAsync(account.UserId, "Wrong1Password", NewPassword, CancellationToken.None);

        Assert.Equal(ChangePasswordResult.WrongCurrentPassword, result);
        Assert.Equal(CredentialsOutcome.Found, (await account.SignInAsync(Password)).Outcome);
        Assert.Equal(stampBefore, await account.SecurityStampAsync());
    }

    [Fact]
    public async Task Rejected_new_password_leaves_nothing_for_a_later_save_in_the_same_scope_to_write()
    {
        await using var account = await TestAccount.CreateAsync();
        var scope = account.NewScope();
        var service = scope.GetRequiredService<IAccountService>();

        Assert.Equal(ChangePasswordResult.PasswordRejected, await service.ChangePasswordAsync(account.UserId, Password, "short", CancellationToken.None));
        await scope.GetRequiredService<AppDbContext>().SaveChangesAsync();

        Assert.Equal(CredentialsOutcome.Found, (await account.SignInAsync(Password)).Outcome);
    }

    [Fact]
    public async Task Change_lost_to_a_parallel_change_is_not_written_by_a_later_save_in_the_same_scope()
    {
        await using var account = await TestAccount.CreateAsync();

        // This request has the user loaded, then another request changes the password: this request's copy is stale.
        var scope = account.NewScope();
        await scope.GetRequiredService<UserManager<ApplicationUser>>().FindByIdAsync(account.UserId.ToString());
        Assert.Equal(
            ChangePasswordResult.Changed,
            await account.Service().ChangePasswordAsync(account.UserId, Password, "OtherPassword3", CancellationToken.None));
        var stampAfterOtherChange = await account.SecurityStampAsync();

        // Identity sets the new hash and stamp on the stale copy, then the save fails on the concurrency stamp.
        var result = await scope.GetRequiredService<IAccountService>()
            .ChangePasswordAsync(account.UserId, Password, NewPassword, CancellationToken.None);
        await scope.GetRequiredService<AppDbContext>().SaveChangesAsync();

        Assert.Equal(ChangePasswordResult.WrongCurrentPassword, result);
        Assert.Equal(CredentialsOutcome.Found, (await account.SignInAsync("OtherPassword3")).Outcome);
        Assert.Equal(CredentialsOutcome.WrongPassword, (await account.SignInAsync(NewPassword)).Outcome);
        Assert.Equal(stampAfterOtherChange, await account.SecurityStampAsync());
    }

    [Fact]
    public async Task Password_Identity_rejects_is_password_rejected()
    {
        await using var account = await TestAccount.CreateAsync();

        var result = await account.Service().ChangePasswordAsync(account.UserId, Password, "short", CancellationToken.None);

        Assert.Equal(ChangePasswordResult.PasswordRejected, result);
        Assert.Equal(CredentialsOutcome.Found, (await account.SignInAsync(Password)).Outcome);
    }

    [Fact]
    public async Task Unknown_user_is_user_not_found()
    {
        await using var account = await TestAccount.CreateAsync();

        var result = await account.Service().ChangePasswordAsync(Guid.NewGuid(), Password, NewPassword, CancellationToken.None);

        Assert.Equal(ChangePasswordResult.UserNotFound, result);
    }

    [Fact]
    public async Task Two_parallel_changes_from_the_same_password_let_only_one_win()
    {
        await using var account = await TestAccount.CreateAsync();

        // Each in its own scope (its own DbContext), as two requests are; each in a transaction, as the handler runs it.
        var results = await Task.WhenAll(
            account.ChangeInTransactionAsync("FirstPassword1"),
            account.ChangeInTransactionAsync("SecondPassword2"));

        Assert.Single(results, ChangePasswordResult.Changed);
        Assert.Single(results, ChangePasswordResult.WrongCurrentPassword);
        Assert.Equal(CredentialsOutcome.WrongPassword, (await account.SignInAsync(Password)).Outcome);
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
            var email = $"password-change-{Guid.NewGuid():N}@example.com";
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

        public Task<CredentialsResult> SignInAsync(string password) =>
            Service().FindByCredentialsAsync(Email, password, CancellationToken.None);

        public async Task<string?> SecurityStampAsync() =>
            await NewScope().GetRequiredService<UserManager<ApplicationUser>>().Users
                .AsNoTracking()
                .Where(user => user.Id == UserId)
                .Select(user => user.SecurityStamp)
                .SingleAsync();

        public async Task<ChangePasswordResult> ChangeInTransactionAsync(string newPassword)
        {
            var scope = NewScope();
            var unitOfWork = scope.GetRequiredService<Application.Persistence.IUnitOfWork>();
            var service = scope.GetRequiredService<IAccountService>();
            return await unitOfWork.ExecuteInTransactionAsync(
                cancellationToken => service.ChangePasswordAsync(UserId, Password, newPassword, cancellationToken),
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

        public IServiceProvider NewScope()
        {
            var scope = _services.CreateScope();
            _scopes.Add(scope);
            return scope.ServiceProvider;
        }
    }
}