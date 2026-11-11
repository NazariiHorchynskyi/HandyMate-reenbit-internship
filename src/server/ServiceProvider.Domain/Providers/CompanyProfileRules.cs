namespace ServiceProvider.Domain.Providers;

/// <summary>
/// The limits and formats of the Company profile (Story 1.5, Design Note 1.5-T1, decision C). The Application
/// validator turns a broken rule into a field error code; the <see cref="Provider"/> methods and
/// <see cref="PostalAddress.Create"/> guard the same rules by throwing, so the two never drift apart.
/// </summary>
public static class CompanyProfileRules
{
    /// <summary>The longest business name.</summary>
    public const int BusinessNameMaxLength = 30;

    /// <summary>The most phone numbers a Provider can keep.</summary>
    public const int MaxPhones = 5;

    /// <summary>A stored phone number: 10 digits, area code and number, no formatting.</summary>
    public const int PhoneLength = 10;

    /// <summary>The longest whole address: the trimmed street, apartment, city, state and ZIP added together.</summary>
    public const int AddressMaxLength = 100;

    // The 50 states and DC; territories are not included (Design Note 1.5-T1, section 7).
    private static readonly HashSet<string> States = new(StringComparer.Ordinal)
    {
        "AL", "AK", "AZ", "AR", "CA", "CO", "CT", "DE", "DC", "FL", "GA", "HI", "ID", "IL", "IN", "IA", "KS",
        "KY", "LA", "ME", "MD", "MA", "MI", "MN", "MS", "MO", "MT", "NE", "NV", "NH", "NJ", "NM", "NY", "NC",
        "ND", "OH", "OK", "OR", "PA", "RI", "SC", "SD", "TN", "TX", "UT", "VT", "VA", "WA", "WV", "WI", "WY",
    };

    /// <summary>Trims a text value; an empty or whitespace-only value becomes null.</summary>
    public static string? Clean(string? value)
    {
        var trimmed = value?.Trim();
        return string.IsNullOrEmpty(trimmed) ? null : trimmed;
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

    /// <summary>Whether <paramref name="state"/> is the two-letter code of one of the 50 states or DC, e.g. <c>TX</c>.</summary>
    public static bool IsValidState(string state) => States.Contains(state);

    /// <summary>Whether <paramref name="zip"/> is <c>12345</c> or <c>12345-6789</c>.</summary>
    public static bool IsValidZip(string zip) =>
        zip.Length switch
        {
            5 => zip.All(char.IsAsciiDigit),
            10 => zip[5] == '-' && zip[..5].All(char.IsAsciiDigit) && zip[6..].All(char.IsAsciiDigit),
            _ => false,
        };

    /// <summary>The length of a whole address: its parts (null counts as 0) added together, separators not counted.</summary>
    public static int AddressLength(params string?[] parts) => parts.Sum(part => part?.Length ?? 0);
}