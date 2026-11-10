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

    /// <summary>
    /// Creates a password reset token for the account with this email, or returns null when there is no such account.
    /// Does not change the security stamp, so earlier unused links keep working until one link is used (Design Note 1.4-T1, decision 2).
    /// </summary>
    Task<PasswordResetToken?> CreatePasswordResetTokenAsync(string email, CancellationToken cancellationToken);

    /// <summary>True when the reset token is valid for the user now: not changed, not expired, not used. False for an unknown user.</summary>
    Task<bool> IsPasswordResetTokenValidAsync(Guid userId, string token, CancellationToken cancellationToken);

    /// <summary>
    /// Sets the new password and a new security stamp (which cancels this and every other open reset link) and marks
    /// the email confirmed, in one save. Run it inside the caller's transaction.
    /// </summary>
    /// <param name="userId">The user from the link.</param>
    /// <param name="token">The token from the link. A secret: never logged.</param>
    /// <param name="newPassword">Already checked against <see cref="PasswordPolicy"/>. Never logged.</param>
    /// <param name="cancellationToken">Checked once before the work starts; the lookup and the save do not observe it.</param>
    Task<ResetPasswordResult> ResetPasswordAsync(Guid userId, string token, string newPassword, CancellationToken cancellationToken);
}

/// <param name="UserId">The user the token belongs to; it goes into the link next to the token.</param>
/// <param name="Email">
/// The address stored on the account: the only address the link may be sent to. Never the one typed in the request,
/// which can be a look-alike that Identity's normalizer matches to this account. Personal data: never logged.
/// </param>
/// <param name="Token">The opaque token. A secret: never logged.</param>
public sealed record PasswordResetToken(Guid UserId, string Email, string Token)
{
    // Neither the token nor the email may end up in logs through the record's generated ToString.
    public override string ToString() => $"{nameof(PasswordResetToken)} {{ UserId = {UserId} }}";
}

public enum ResetPasswordResult
{
    Reset,

    /// <summary>
    /// The user does not exist, or the token is wrong, changed, expired or already used; also when a parallel reset
    /// with the same link saved first.
    /// </summary>
    LinkInvalid,

    /// <summary>Identity rejected the password. Not expected after <see cref="PasswordPolicy"/> passed.</summary>
    PasswordRejected,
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