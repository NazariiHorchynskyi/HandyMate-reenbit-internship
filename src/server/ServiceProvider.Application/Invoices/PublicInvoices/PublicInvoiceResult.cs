namespace ServiceProvider.Application.Invoices.PublicInvoices;

public enum PublicInvoiceOutcome
{
    Found,

    /// <summary>An unknown or badly shaped token, a deleted Invoice, or a Pending one whose link does not work: one answer, 404.</summary>
    LinkExpired,

    /// <summary>The Invoice is Canceled, whatever its link time: 410.</summary>
    Canceled,
}

/// <summary>The answer of a public read: the outcome and, only when found, the value.</summary>
public sealed record PublicInvoiceResult<T>(PublicInvoiceOutcome Outcome, T? Value)
    where T : class;

/// <summary>Makes the answers of a public read.</summary>
public static class PublicInvoiceResult
{
    public static PublicInvoiceResult<T> LinkExpired<T>()
        where T : class => new(PublicInvoiceOutcome.LinkExpired, null);

    public static PublicInvoiceResult<T> Canceled<T>()
        where T : class => new(PublicInvoiceOutcome.Canceled, null);

    public static PublicInvoiceResult<T> Found<T>(T value)
        where T : class => new(PublicInvoiceOutcome.Found, value);
}