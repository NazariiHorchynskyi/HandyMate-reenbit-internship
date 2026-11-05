using System.Net;

namespace ServiceProvider.Application.Email;

/// <summary>
/// The email with the link that confirms an address.
/// The text is a placeholder until the final text is agreed (Design Note, section 7, question 2): it is all in this file,
/// so changing it is a change of this file only. The sender name is the <c>Email:SenderName</c> setting, not text here.
/// </summary>
public static class ConfirmationEmail
{
    public const string Subject = "Confirm your email";

    public static EmailMessage Create(string to, Uri confirmationLink)
    {
        ArgumentNullException.ThrowIfNull(confirmationLink);

        var link = confirmationLink.AbsoluteUri;

        var plainText = $"Confirm your email address by opening this link:\r\n\r\n{link}\r\n\r\n"
            + "The link works for 60 minutes. If you did not create an account, you can ignore this email.";

        // The link has '&' in it, which must be written as &amp; inside HTML.
        var encodedLink = WebUtility.HtmlEncode(link);
        var html = "<p>Confirm your email address by opening this link:</p>"
            + $"<p><a href=\"{encodedLink}\">Confirm email</a></p>"
            + $"<p>If the button does not work, copy this address into your browser:<br>{encodedLink}</p>"
            + "<p>The link works for 60 minutes. If you did not create an account, you can ignore this email.</p>";

        return new EmailMessage(to, Subject, html, plainText);
    }
}