using ServiceProvider.Domain.Providers;

namespace ServiceProvider.Application.Auth;

/// <summary>Creates and finds sign-in accounts (implemented with ASP.NET Core Identity in Infrastructure).</summary>
public interface IAccountService
{
    /// <summary>
    /// Creates the sign-in user with id <c>provider.UserId</c> and saves <paramref name="provider"/>, in one
    /// transaction: either both are saved or neither is.
    /// </summary>
    Task<CreateAccountResult> CreateAsync(
        string email,
        string password,
        Provider provider,
        CancellationToken cancellationToken);
}

public enum CreateAccountResult
{
    Created,

    /// <summary>The email already has an account (also when a parallel sign-up won the race).</summary>
    EmailTaken,

    /// <summary>Identity rejected the password. Not expected after <see cref="PasswordPolicy"/> passed.</summary>
    PasswordRejected,
}