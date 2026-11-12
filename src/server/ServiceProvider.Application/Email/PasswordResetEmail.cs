using System.Net;

namespace ServiceProvider.Application.Email;

/// <summary>
/// The email with the link that sets a new password (Story 1.4).
/// The text is a placeholder until the final text is agreed (Design Note 1.4-T1, section 7, question 4): it is all in this file,
/// so changing it is a change of this file only. The sender name is the <c>Email:SenderName</c> setting, not text here.
/// </summary>
public static class PasswordResetEmail
{
    public const string Subject = "Reset your password";

    public static EmailMessage Create(string to, Uri resetLink)
    {
        ArgumentNullException.ThrowIfNull(resetLink);

        var link = resetLink.AbsoluteUri;

        var plainText = $"Set a new password for your account by opening this link:\r\n\r\n{link}\r\n\r\n"
            + "The link works for 60 minutes. If you did not ask to reset your password, you can ignore this email.";

        // The link has '&' in it, which must be written as &amp; inside HTML.
        var encodedLink = WebUtility.HtmlEncode(link);
        var html = "<p>Set a new password for your account by opening this link:</p>"
            + $"<p><a href=\"{encodedLink}\">Reset password</a></p>"
            + "<p>The link works for 60 minutes. If you did not ask to reset your password, you can ignore this email.</p>";

        return new EmailMessage(to, Subject, html, plainText);
    }
}