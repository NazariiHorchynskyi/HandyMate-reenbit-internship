using System.Text;

namespace ServiceProvider.Domain.Providers;

/// <summary>
/// The limits and formats of the Company profile (Story 1.5, Design Note 1.5-T1, decision C). The Application
/// validator turns a broken rule into a field error code; the <see cref="Provider"/> methods guard the same rules by
/// throwing, so the two never drift apart.
/// </summary>
public static class CompanyProfileRules
{
    /// <summary>The longest business name.</summary>
    public const int BusinessNameMaxLength = 30;

    /// <summary>The most phone numbers a Provider can keep.</summary>
    public const int MaxPhones = 2;

    /// <summary>A stored phone number: 10 digits, area code and number, no formatting.</summary>
    public const int PhoneLength = 10;

    /// <summary>The longest address, counted after <see cref="CleanAddress"/>.</summary>
    public const int AddressMaxLength = 100;

    /// <summary>The longest profile email, counted after trimming: the column size, and the practical limit of an email address.</summary>
    public const int EmailMaxLength = 254;

    /// <summary>The longest logo blob name (<c>{providerId}/{guid}.png</c> is 77 characters; the column has room to spare).</summary>
    public const int LogoBlobNameMaxLength = 200;

    /// <summary>The characters an address may have besides Latin letters and digits.</summary>
    public const string AddressPunctuation = " .,'\"&/()!-";

    /// <summary>Trims a text value; an empty or whitespace-only value becomes null.</summary>
    public static string? Clean(string? value)
    {
        var trimmed = value?.Trim();
        return string.IsNullOrEmpty(trimmed) ? null : trimmed;
    }

    /// <summary>
    /// Cleans an address as typed: curly quotes from phone keyboards (<c>’ ‘</c> and <c>“ ”</c>) become <c>'</c> and
    /// <c>"</c>, the ends are trimmed and every run of whitespace becomes one space. Empty after cleanup means no address.
    /// </summary>
    /// <param name="value">The address as typed, e.g. <c>"  12  Main St, Apt 4 "</c>.</param>
    /// <returns>The cleaned address, e.g. <c>"12 Main St, Apt 4"</c>; null when nothing is left.</returns>
    public static string? CleanAddress(string? value)
    {
        if (value is null)
        {
            return null;
        }

        var cleaned = new StringBuilder(value.Length);
        var pendingSpace = false;
        foreach (var character in value)
        {
            if (char.IsWhiteSpace(character))
            {
                pendingSpace = cleaned.Length > 0;
                continue;
            }

            if (pendingSpace)
            {
                cleaned.Append(' ');
                pendingSpace = false;
            }

            cleaned.Append(character switch
            {
                '\u2018' or '\u2019' => '\'',
                '\u201C' or '\u201D' => '"',
                _ => character,
            });
        }

        return cleaned.Length == 0 ? null : cleaned.ToString();
    }

    /// <summary>
    /// Whether a cleaned address has only allowed characters: Latin letters (A–Z, a–z), digits, the space and
    /// <c>. , ' " &amp; / ( ) ! -</c>. Letters such as <c>é</c> or <c>ñ</c> and signs such as <c>#</c> are not allowed.
    /// </summary>
    public static bool IsValidAddressText(string address)
    {
        ArgumentNullException.ThrowIfNull(address);

        return address.All(character => char.IsAsciiLetterOrDigit(character) || AddressPunctuation.Contains(character));
    }

    /// <summary>
    /// Turns a US phone number as typed into its 10 digits: removes spaces, <c>( ) - .</c> and a leading
    /// <c>+1</c> or <c>1</c>. Exactly 10 digits must remain, and the area code and the exchange start with 2–9.
    /// </summary>
    /// <param name="value">The phone number as typed, e.g. <c>(555) 234-5678</c> or <c>+1 555.234.5678</c>.</param>
    /// <param name="normalized">The 10 digits, e.g. <c>5552345678</c>; null when the number is not valid.</param>
    public static bool TryNormalizePhone(string? value, out string? normalized)
    {
        normalized = null;
        if (value is null)
        {
            return false;
        }

        var stripped = string.Concat(value.Where(c => !char.IsWhiteSpace(c) && c is not ('(' or ')' or '-' or '.')));
        if (stripped.StartsWith("+1", StringComparison.Ordinal))
        {
            stripped = stripped[2..];
        }
        else if (stripped.StartsWith('1'))
        {
            stripped = stripped[1..];
        }

        if (stripped.Length != PhoneLength
            || !stripped.All(char.IsAsciiDigit)
            || stripped[0] is '0' or '1'
            || stripped[3] is '0' or '1')
        {
            return false;
        }

        normalized = stripped;
        return true;
    }
}