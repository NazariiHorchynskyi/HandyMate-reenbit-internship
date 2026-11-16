using System.Globalization;
using System.Text;

using ServiceProvider.Domain.Providers;

namespace ServiceProvider.Domain.Customers;

/// <summary>
/// The limits and formats of a Customer card (Story 2.1, Design Note 2.1-T2). The Application validator turns a broken
/// rule into a field error code; the <see cref="Customer"/> methods guard the same rules by throwing, so the two never
/// drift apart.
/// </summary>
public static class CustomerRules
{
    /// <summary>The longest name (the Customer's and the On-site contact's), counted after <see cref="CleanText"/>.</summary>
    public const int NameMaxLength = 100;

    /// <summary>The longest email, counted after trimming: the column size, as for the profile email.</summary>
    public const int EmailMaxLength = CompanyProfileRules.EmailMaxLength;

    /// <summary>The most phone numbers a Customer can have.</summary>
    public const int MaxPhones = 3;

    /// <summary>The most Addresses a Customer can have.</summary>
    public const int MaxAddresses = 3;

    /// <summary>The longest Address, counted after <see cref="CleanText"/>.</summary>
    public const int AddressMaxLength = 250;

    /// <summary>The longest label text of an Address labelled Other, counted after <see cref="CleanText"/>.</summary>
    public const int OtherLabelMaxLength = 20;

    /// <summary>The longest private notes, counted after trimming, in .NET characters (an emoji counts 2).</summary>
    public const int NotesMaxLength = 1000;

    /// <summary>
    /// The characters a name may have besides letters and digits: the Business name's signs
    /// (<see cref="CompanyProfileRules.AddressPunctuation"/>), so a business such as <c>Smith &amp; Sons</c> fits (BA
    /// decision, 16.11).
    /// </summary>
    public const string NamePunctuation = CompanyProfileRules.AddressPunctuation;

    /// <summary>
    /// The characters an Address may have besides letters and digits: the Company profile's address signs plus <c>#</c>.
    /// The Company profile rule itself does not change.
    /// </summary>
    public const string AddressPunctuation = CompanyProfileRules.AddressPunctuation + "#";

    /// <summary>
    /// Cleans a name, an Address or a label as typed: like <see cref="CompanyProfileRules.CleanAddress"/> (curly quotes
    /// become straight ones, the ends are trimmed, every run of whitespace becomes one space), then in the composed
    /// Unicode form, so an <c>é</c> typed as <c>e</c> plus an accent counts as one letter.
    /// </summary>
    /// <returns>The cleaned text, e.g. <c>"Mary-Jane O'Brien"</c>; null when nothing is left.</returns>
    public static string? CleanText(string? value) =>
        CompanyProfileRules.CleanAddress(value)?.Normalize(NormalizationForm.FormC);

    /// <summary>Trims the private notes; line breaks inside stay. Empty means no notes.</summary>
    /// <returns>The trimmed notes; null when nothing is left.</returns>
    public static string? CleanNotes(string? value) => CompanyProfileRules.Clean(value);

    /// <summary>
    /// Whether a cleaned name has only letters (accents included), the digits 0–9, the space and
    /// <c>. , ' " &amp; / ( ) ! -</c>, and at least one letter or digit: <c>José García</c>, <c>Smith &amp; Sons</c> and
    /// <c>3M Property</c> are fine, <c>John #2</c>, <c>a@b</c> and <c>-.'</c> are not.
    /// </summary>
    public static bool IsValidNameText(string name)
    {
        ArgumentNullException.ThrowIfNull(name);

        var hasLetterOrDigit = false;
        foreach (var rune in name.EnumerateRunes())
        {
            if (Rune.IsLetter(rune) || IsAsciiDigit(rune))
            {
                hasLetterOrDigit = true;
            }
            else if (!IsMark(rune) && !IsOneOf(rune, NamePunctuation))
            {
                return false;
            }
        }

        return hasLetterOrDigit;
    }

    /// <summary>
    /// Whether a cleaned Address or Other label has only letters (accents included), the digits 0–9, the space and
    /// <c>. , ' " &amp; / ( ) ! - #</c>.
    /// </summary>
    public static bool IsValidAddressText(string address)
    {
        ArgumentNullException.ThrowIfNull(address);

        foreach (var rune in address.EnumerateRunes())
        {
            if (!Rune.IsLetter(rune) && !IsMark(rune) && !IsAsciiDigit(rune) && !IsOneOf(rune, AddressPunctuation))
            {
                return false;
            }
        }

        return true;
    }

    /// <summary>
    /// A phone number as typed, normalized to its 10 digits by the Company profile rule
    /// (<see cref="CompanyProfileRules.TryNormalizePhone"/>), so every phone in the app is stored the same way.
    /// </summary>
    public static bool TryNormalizePhone(string? value, out string? normalized) =>
        CompanyProfileRules.TryNormalizePhone(CompanyProfileRules.Clean(value), out normalized);

    // An accent that did not combine into its letter (no composed form exists for that pair).
    private static bool IsMark(Rune rune) =>
        Rune.GetUnicodeCategory(rune) is UnicodeCategory.NonSpacingMark or UnicodeCategory.SpacingCombiningMark;

    private static bool IsAsciiDigit(Rune rune) => rune.IsAscii && char.IsAsciiDigit((char)rune.Value);

    private static bool IsOneOf(Rune rune, string characters) => rune.IsAscii && characters.Contains((char)rune.Value);
}