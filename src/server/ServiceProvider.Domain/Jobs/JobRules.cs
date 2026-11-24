using ServiceProvider.Domain.Customers;

namespace ServiceProvider.Domain.Jobs;

/// <summary>
/// The limits of a Job and its Visits (Story 3.1, Design Note 3.1-T1a/T1b). The Application validator turns a broken
/// rule into a field error code; <see cref="Job.Create"/> guards the same rules by throwing. The address keeps the
/// Customer address rules: <see cref="CustomerRules.CleanText"/>, up to <see cref="AddressMaxLength"/> and
/// <see cref="CustomerRules.IsValidAddressText"/>.
/// </summary>
/// <remarks>Stub (3.1-T1a): the methods are implemented in 3.1-T1b.</remarks>
public static class JobRules
{
    /// <summary>The longest description, counted after <see cref="CleanText"/>.</summary>
    public const int DescriptionMaxLength = 100;

    /// <summary>The longest Visit purpose, counted after <see cref="CleanText"/>.</summary>
    public const int PurposeMaxLength = 100;

    /// <summary>The longest address, counted after <see cref="CustomerRules.CleanText"/>: the Customer Address limit.</summary>
    public const int AddressMaxLength = CustomerRules.AddressMaxLength;

    /// <summary>The fewest Visits a new Job can have.</summary>
    public const int MinVisits = 1;

    /// <summary>The most Visits a new Job can have.</summary>
    public const int MaxVisits = 5;

    /// <summary>Trims a description or a Visit purpose and puts it in Unicode form C; spaces inside are kept.</summary>
    /// <returns>The cleaned text; null when nothing is left.</returns>
    public static string? CleanText(string? value) => throw new NotImplementedException();

    /// <summary>Whether the text has no line break (<c>\r</c>, <c>\n</c>, U+0085, U+2028, U+2029).</summary>
    public static bool IsSingleLine(string text) => throw new NotImplementedException();
}