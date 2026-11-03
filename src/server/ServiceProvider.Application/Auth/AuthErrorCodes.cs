namespace ServiceProvider.Application.Auth;

/// <summary>
/// Stable error codes of the auth feature. They are a public contract: the frontend maps each code to text,
/// so a code is never renamed. Messages never say whether an email is registered (decision D6).
/// </summary>
/// <remarks>Feature-scoped for now; aligned with the shared ErrorCodes from 1.1-T3 once it is merged.</remarks>
public static class AuthErrorCodes
{
    /// <summary>The email is empty, too long or not a valid address.</summary>
    public const string EmailInvalid = "auth.email_invalid";

    /// <summary>The password breaks D2 (8+ characters, a capital letter and a digit) or is too long.</summary>
    public const string PasswordTooWeak = "auth.password_too_weak";

    /// <summary>The account could not be created. Used for an already registered email, without saying so.</summary>
    public const string SignUpFailed = "auth.sign_up_failed";
}