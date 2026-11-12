using System.Net;

namespace ServiceProvider.Application.Email;

/// <summary>
/// The notice that the password of the account was changed (Story 1.4, Design Note 1.4-T3), so a change made by someone
/// else does not go unnoticed. It does not say how the password was changed, so Story 1.9 (password change in Account
/// settings) can send it as is. All the text is in this file; the sender name is the <c>Email:SenderName</c> setting.
/// </summary>
public static class PasswordChangedEmail
{
    public const string Subject = "Your password was changed";

    /// <param name="to">The address stored on the account.</param>
    /// <param name="forgotPasswordLink">The Forgot password page, without a token.</param>
    public static EmailMessage Create(string to, Uri forgotPasswordLink)
    {
        ArgumentNullException.ThrowIfNull(forgotPasswordLink);

        var link = forgotPasswordLink.AbsoluteUri;

        var plainText = "The password for your account was just changed.\r\n\r\n"
            + "If you did this, there's nothing else to do. If you didn't, reset your password now:\r\n\r\n"
            + link;

        var encodedLink = WebUtility.HtmlEncode(link);
        var html = "<p>The password for your account was just changed.</p>"
            + "<p>If you did this, there's nothing else to do. If you didn't, reset your password now:</p>"
            + $"<p><a href=\"{encodedLink}\">Reset password</a></p>";

        return new EmailMessage(to, Subject, html, plainText);
    }
}