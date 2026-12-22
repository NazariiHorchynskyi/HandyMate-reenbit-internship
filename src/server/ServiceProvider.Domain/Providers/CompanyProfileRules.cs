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

    /// <summary>The characters a name may have besides letters and digits: the business name, and a Customer's names.</summary>
    public const string NamePunctuation = " .,'\"&/()!-";

    /// <summary>
    /// The characters an address may have besides letters and digits: the signs of a name plus <c># : ;</c>. The Company
    /// address, a Customer's Address and a Job's address share it.
    /// </summary>
    public const string AddressPunctuation = NamePunctuation + "#:;";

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
    /// Cleans a name, or another text with letters of any language: like <see cref="CleanAddress"/>, then in the composed
    /// Unicode form, so an <c>é</c> typed as <c>e</c> plus an accent counts as one letter.
    /// </summary>
    /// <returns>The cleaned text, e.g. <c>"Mary-Jane O'Brien"</c>; null when nothing is left.</returns>
    public static string? CleanText(string? value) => CleanAddress(value)?.Normalize(NormalizationForm.FormC);

    /// <summary>
    /// Cleans a business name as typed: <see cref="CleanText"/>, and the dashes phone keyboards make of <c>--</c>
    /// (<c>–</c> and <c>—</c>) become <c>-</c>. Empty after cleanup means no name.
    /// </summary>
    /// <returns>The cleaned name, e.g. <c>"Joe's Plumbing - Austin"</c>; null when nothing is left.</returns>
    public static string? CleanBusinessName(string? value) => CleanText(value)?.Replace('\u2013', '-').Replace('\u2014', '-');

    /// <summary>
    /// Whether a cleaned business name has only Latin letters (accents included), the digits 0–9, the space and
    /// <c>. , ' " &amp; / ( ) ! -</c>, and at least one letter or digit: <c>Peña &amp; Sons</c> and <c>3M Property</c> are fine;
    /// Cyrillic, an emoji, <c>Ace #1</c> and <c>-</c> are not (BUG-038). A Customer's name also takes other alphabets.
    /// </summary>
    public static bool IsValidBusinessNameText(string name)
    {
        ArgumentNullException.ThrowIfNull(name);

        return name.All(character => IsLatinLetterOrDigit(character) || NamePunctuation.Contains(character))
            && name.Any(IsLatinLetterOrDigit);
    }

    // A–Z, a–z, 0–9 and the accented Latin letters À–ɏ without × and ÷. Keep equal to the client's onboarding-validators.ts.
    private static bool IsLatinLetterOrDigit(char character) =>
        char.IsAsciiLetterOrDigit(character) || character is (>= '\u00C0' and <= '\u024F') and not ('\u00D7' or '\u00F7');

    /// <summary>
    /// Whether a cleaned address has only allowed characters: Latin letters (A–Z, a–z), digits, the space and
    /// <c>. , ' " &amp; / ( ) ! - # : ;</c>. Letters such as <c>é</c> or <c>ñ</c> are not allowed.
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