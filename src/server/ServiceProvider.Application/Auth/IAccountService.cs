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

    /// <summary>
    /// The account with this email and password, or null when the email is unknown or the password is wrong.
    /// Both failures take about the same time, so the response time does not tell whether the email exists (D6).
    /// </summary>
    Task<AccountIds?> FindByCredentialsAsync(string email, string password, CancellationToken cancellationToken);

    /// <summary>The Provider of the user, or null if the user no longer exists.</summary>
    Task<Guid?> FindProviderIdAsync(Guid userId, CancellationToken cancellationToken);

    /// <summary>The email of the user and whether it is confirmed, or null if the user no longer exists.</summary>
    Task<AccountEmail?> FindEmailAsync(Guid userId, CancellationToken cancellationToken);
}

/// <param name="Email">The address the user signed up with. Personal data: never logged.</param>
/// <param name="EmailConfirmed">True once the user followed the confirmation link.</param>
public sealed record AccountEmail(string Email, bool EmailConfirmed)
{
    // The email is personal data and must not end up in logs through the record's generated ToString.
    public override string ToString() => $"{nameof(AccountEmail)} {{ EmailConfirmed = {EmailConfirmed} }}";
}

/// <param name="UserId">The Identity user.</param>
/// <param name="ProviderId">The user's Provider.</param>
public sealed record AccountIds(Guid UserId, Guid ProviderId);

public enum CreateAccountResult
{
    Created,

    /// <summary>The email already has an account (also when a parallel sign-up won the race).</summary>
    EmailTaken,

    /// <summary>Identity rejected the password. Not expected after <see cref="PasswordPolicy"/> passed.</summary>
    PasswordRejected,
}