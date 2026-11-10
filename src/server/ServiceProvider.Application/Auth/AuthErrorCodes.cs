namespace ServiceProvider.Application.Auth;

/// <summary>
/// Stable error codes of the auth feature. They are a public contract: the frontend maps each code to text,
/// so a code is never renamed. Messages never say whether an email is registered (decision D6).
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

    /// <summary>Wrong email or password, never saying which one (D6). Also for an empty or too long input.</summary>
    public const string InvalidCredentials = "auth.invalid_credentials";

    /// <summary>The refresh token is unknown, expired, revoked or already used; the user signs in again.</summary>
    public const string RefreshTokenInvalid = "auth.refresh_token_invalid";

    /// <summary>
    /// The password reset link is wrong, changed, expired, already used, or for an unknown user (one code for all).
    /// The client offers to request a new link.
    /// </summary>
    public const string ResetLinkInvalid = "auth.reset_link_invalid";
}