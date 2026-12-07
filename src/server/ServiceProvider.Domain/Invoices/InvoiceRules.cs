using System.Globalization;

namespace ServiceProvider.Domain.Invoices;

/// <summary>The Invoice rules (Story 5.1, Design Note 5.1-T1): the number format. The Line item and money rules are the Estimate's, as the values are copied from it.</summary>
public static class InvoiceRules
{
    /// <summary>The Invoice number prefix.</summary>
    public const string NumberPrefix = "I-";

    /// <summary>The number of the <paramref name="sequence"/>th Invoice of a Provider: <c>I-0001</c>; no upper limit (<c>I-10000</c> follows <c>I-9999</c>).</summary>
    public static string FormatNumber(int sequence)
    {
        ArgumentOutOfRangeException.ThrowIfLessThan(sequence, 1);

        throw new NotImplementedException(string.Create(CultureInfo.InvariantCulture, $"5.1-T1: {NumberPrefix}{sequence}"));
    }
}