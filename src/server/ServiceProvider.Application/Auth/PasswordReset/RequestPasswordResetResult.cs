namespace ServiceProvider.Application.Auth.PasswordReset;

/// <summary>The answer to a password reset request (Design Note 1.4-T5).</summary>
public enum RequestPasswordResetResult
{
    /// <summary>
    /// The email has an account: the link was queued, or one was already sent to the address in the last minute (silent).
    /// </summary>
    Accepted,

    /// <summary>No account has this email (also an empty, too long or invalid one). Nothing is sent.</summary>
    AccountNotFound,
}