using System.Net.Mail;

namespace ServiceProvider.Application.Auth;

/// <summary>What counts as a valid sign-in email. Shared by sign-up and resending the confirmation email.</summary>
internal static class EmailAddressRules
{
    /// <summary>The Identity column length for emails.</summary>
    public const int MaxLength = 256;

    public static bool IsValid(string email) =>
        email.Length is > 0 and <= MaxLength
        // MailAddress also accepts "Name <a@b.com>"; the parsed address must be the whole input.
        && MailAddress.TryCreate(email, out var address)
        && address.Address == email
        && !email.Any(char.IsWhiteSpace);
}