namespace ServiceProvider.Application.Auth;

/// <summary>Builds links to pages of the client application (the Angular app), for use in emails.</summary>
public interface IClientLinkBuilder
{
    /// <summary>The link the user opens to confirm the email. The client page sends the two values to <c>POST /api/auth/confirm-email</c>.</summary>
    Uri EmailConfirmationLink(Guid userId, string token);

    /// <summary>
    /// The link the user opens to set a new password. The client page sends the two values to
    /// <c>POST /api/auth/reset-password/check</c> and <c>POST /api/auth/reset-password</c>.
    /// </summary>
    Uri PasswordResetLink(Guid userId, string token);

    /// <summary>
    /// The Forgot password page, with no token: the "Your password was changed" email points to it, so a user who did
    /// not change the password can reset it again.
    /// </summary>
    Uri ForgotPasswordLink();
}