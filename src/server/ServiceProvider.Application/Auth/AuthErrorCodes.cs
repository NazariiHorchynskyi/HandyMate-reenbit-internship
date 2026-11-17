namespace ServiceProvider.Application.Auth;

/// <summary>
/// Stable error codes of the auth feature. They are a public contract: the frontend maps each code to text,
/// so a code is never renamed. Sign-up messages never say whether an email is registered (decision D6); sign-in and
/// forgot-password say when an email has no account (client decision 2026-11-12, Design Note 1.4-T5).
/// </summary>
/// <remarks>Application handlers return these codes; the Api's ErrorCodes references them, so each string is defined once.</remarks>
public static class AuthErrorCodes
{
    /// <summary>The email is empty, too long or not a valid address.</summary>
    public const string EmailInvalid = "auth.email_invalid";

    /// <summary>The password breaks D2 (8+ characters, a capital letter and a digit) or is too long.</summary>
    public const string PasswordTooWeak = "auth.password_too_weak";

    /// <summary>The account could not be created. Used for an already registered email, without saying so.</summary>
    public const string SignUpFailed = "auth.sign_up_failed";

    /// <summary>The email confirmation link is wrong, changed or expired. The client offers to send a new one.</summary>
    public const string ConfirmationLinkInvalid = "auth.confirmation_link_invalid";

    /// <summary>The email has an account but the password is wrong. Also for an empty or too long input.</summary>
    public const string InvalidCredentials = "auth.invalid_credentials";

    /// <summary>
    /// No account has this email (sign-in and forgot-password). The client offers to create an account
    /// (client decision 2026-11-12, Design Note 1.4-T5).
    /// </summary>
    public const string AccountNotFound = "auth.account_not_found";

    /// <summary>The refresh token is unknown, expired, revoked or already used; the user signs in again.</summary>
    public const string RefreshTokenInvalid = "auth.refresh_token_invalid";

    /// <summary>
    /// The password reset link is wrong, changed, expired, already used, or for an unknown user (one code for all).
    /// The client offers to request a new link.
    /// </summary>
    public const string ResetLinkInvalid = "auth.reset_link_invalid";

    /// <summary>
    /// Password change (Story 1.9): the current password is wrong or empty (field error on <c>currentPassword</c>).
    /// A field error, never <c>401</c>, so the client does not take it for an expired session.
    /// </summary>
    public const string CurrentPasswordWrong = "auth.current_password_wrong";

    /// <summary>Password change (Story 1.9): the new password equals the current one (field error on <c>newPassword</c>).</summary>
    public const string PasswordUnchanged = "auth.password_unchanged";
}