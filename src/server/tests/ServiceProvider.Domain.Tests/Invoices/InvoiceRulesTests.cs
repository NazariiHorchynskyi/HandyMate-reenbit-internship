using ServiceProvider.Domain.Invoices;

namespace ServiceProvider.Domain.Tests.Invoices;

/// <summary>The Invoice number format (Story 5.1, FR40): <c>I-</c> and at least 4 digits.</summary>
public sealed class InvoiceRulesTests
{
    [Theory]
    [InlineData(1, "I-0001")]
    [InlineData(42, "I-0042")]
    [InlineData(9999, "I-9999")]
    [InlineData(10000, "I-10000")]
    public void FormatNumber_gives_I_and_at_least_4_digits(int sequence, string expected)
    {
        Assert.Equal(expected, InvoiceRules.FormatNumber(sequence));
    }
}