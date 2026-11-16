using ServiceProvider.Application.Auth;
using ServiceProvider.Domain.Providers;

namespace ServiceProvider.Api.Tests.TestSupport;

/// <summary>
/// An account service for tests that must not need a database: every user exists and has the given email.
/// Only <see cref="FindEmailAsync"/> is supported.
/// </summary>
internal sealed class StubAccountService(AccountEmail account) : IAccountService
{
    public Task<AccountEmail?> FindEmailAsync(Guid userId, CancellationToken cancellationToken) =>
        Task.FromResult<AccountEmail?>(account);

    public Task<CreateAccountResult> CreateAsync(string email, string password, Provider provider, CancellationToken cancellationToken) =>
        throw new NotSupportedException();

    public Task<CredentialsResult> FindByCredentialsAsync(string email, string password, CancellationToken cancellationToken) =>
        throw new NotSupportedException();

    public Task<Guid?> FindProviderIdAsync(Guid userId, CancellationToken cancellationToken) =>
        throw new NotSupportedException();

    public Task<PasswordResetToken?> CreatePasswordResetTokenAsync(string email, CancellationToken cancellationToken) =>
        throw new NotSupportedException();

    public Task<bool> IsPasswordResetTokenValidAsync(Guid userId, string token, CancellationToken cancellationToken) =>
        throw new NotSupportedException();

    public Task<ResetPasswordResult> ResetPasswordAsync(Guid userId, string token, string newPassword, CancellationToken cancellationToken) =>
        throw new NotSupportedException();

    public Task<ChangePasswordResult> ChangePasswordAsync(Guid userId, string currentPassword, string newPassword, CancellationToken cancellationToken) =>
        throw new NotSupportedException();
}