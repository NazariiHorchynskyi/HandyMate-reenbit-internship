using ServiceProvider.Domain.Providers;

namespace ServiceProvider.Domain.Invoices;

/// <summary>
/// The record of the Customer's answer to an Invoice (Story 5.9, Design Note 5.9-T1, decision 13), written in the same save as
/// the answer and never changed. Made by <see cref="Invoice.Pay"/> and <see cref="Invoice.Reject"/>; the email to the Provider reads it.
/// </summary>
public sealed class InvoiceEvent : IProviderOwned
{
    // Used by EF Core to materialize rows; the Domain uses For.
    private InvoiceEvent()
    {
    }

    public Guid Id { get; private set; }

    /// <summary>The Provider of the Invoice.</summary>
    public Guid ProviderId { get; private set; }

    public Guid InvoiceId { get; private set; }

    public InvoiceEventType Type { get; private set; }

    /// <summary>When it happened, with a zero offset.</summary>
    public DateTimeOffset OccurredAt { get; private set; }

    /// <summary>The day it happened, in the Provider's time zone (the same day as on the Invoice).</summary>
    public DateOnly On { get; private set; }

    /// <summary>The Customer's comment of a rejection, as stored on the Invoice; null for a payment.</summary>
    public string? Comment { get; private set; }

    internal static InvoiceEvent For(Invoice invoice, InvoiceEventType type, DateTimeOffset utcNow, DateOnly on, string? comment)
    {
        ArgumentNullException.ThrowIfNull(invoice);

        return new InvoiceEvent
        {
            // A version 7 GUID, made from the time of the answer.
            Id = Guid.CreateVersion7(utcNow),
            ProviderId = invoice.ProviderId,
            InvoiceId = invoice.Id,
            Type = type,
            OccurredAt = utcNow,
            On = on,
            Comment = comment,
        };
    }
}