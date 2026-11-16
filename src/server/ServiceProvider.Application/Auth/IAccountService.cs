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
    /// The account with this email and password, or which of the two failed: the email has no account, or the password
    /// is wrong. Sign-in tells the user when an email has no account (client decision 2026-11-12, Design Note 1.4-T5).
    /// </summary>
    Task<CredentialsResult> FindByCredentialsAsync(string email, string password, CancellationToken cancellationToken);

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

    /// <summary>
    /// Checks the current password, then sets the new password and a new security stamp (which cancels every open
    /// reset and confirmation link), in one save. Nothing is saved when it fails. Run it inside the caller's transaction.
    /// </summary>
    /// <param name="userId">The signed-in user, from the access token.</param>
    /// <param name="currentPassword">The password the user typed as the current one. Never logged.</param>
    /// <param name="newPassword">Already checked against <see cref="PasswordPolicy"/>. Never logged.</param>
    /// <param name="cancellationToken">Checked once before the work starts; the lookup and the save do not observe it.</param>
    Task<ChangePasswordResult> ChangePasswordAsync(
        Guid userId,
        string currentPassword,
        string newPassword,
        CancellationToken cancellationToken);
}

public enum ChangePasswordResult
{
    Changed,

    /// <summary>
    /// The current password is wrong; also when a parallel change of the same password saved first (the current
    /// password the caller checked is no longer the current one).
    /// </summary>
    WrongCurrentPassword,

    /// <summary>Identity rejected the new password. Not expected after <see cref="PasswordPolicy"/> passed.</summary>
    PasswordRejected,

    /// <summary>The user no longer exists (the access token outlived the account).</summary>
    UserNotFound,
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

public enum CredentialsOutcome
{
    /// <summary>The email and the password match an account.</summary>
    Found,

    /// <summary>No account has this email.</summary>
    UnknownEmail,

    /// <summary>The email has an account, but the password is wrong (or the account has no Provider).</summary>
    WrongPassword,
}

/// <param name="Outcome">Whether the account was found, and if not, why.</param>
/// <param name="Account">The account; set only when <paramref name="Outcome"/> is <see cref="CredentialsOutcome.Found"/>.</param>
public sealed record CredentialsResult(CredentialsOutcome Outcome, AccountIds? Account = null)
{
    public static CredentialsResult UnknownEmail { get; } = new(CredentialsOutcome.UnknownEmail);

    public static CredentialsResult WrongPassword { get; } = new(CredentialsOutcome.WrongPassword);

    public static CredentialsResult Found(AccountIds account) => new(CredentialsOutcome.Found, account);
}

public enum CreateAccountResult
{
    Created,

    /// <summary>The email already has an account (also when a parallel sign-up won the race).</summary>
    EmailTaken,

    /// <summary>Identity rejected the password. Not expected after <see cref="PasswordPolicy"/> passed.</summary>
    PasswordRejected,
}