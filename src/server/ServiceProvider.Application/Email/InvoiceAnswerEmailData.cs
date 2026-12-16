using ServiceProvider.Domain.Invoices;

namespace ServiceProvider.Application.Email;

/// <summary>
/// Everything the email of one Customer answer to an Invoice needs (Design Note 5.10/5.11-T1, decision 9), the twin of
/// <see cref="EstimateAnswerEmailData"/>: the event's type, day and comment, the Invoice as saved, the Job's title and the owner's
/// account email. Holds the comment, the Customer name and the address: <see cref="ToString"/> prints only the ids, so it never
/// reaches a log.
/// </summary>
public sealed class InvoiceAnswerEmailData
{
    public required Guid EventId { get; init; }

    public required Guid InvoiceId { get; init; }

    public required InvoiceEventType Type { get; init; }

    /// <summary>The day of the answer in the Provider's time zone, as the event recorded it.</summary>
    public required DateOnly On { get; init; }

    /// <summary>The Customer's comment of a rejection, the event's copy; null for a payment.</summary>
    public string? Comment { get; init; }

    public required string Number { get; init; }

    /// <summary>The Customer's name copied on the Invoice.</summary>
    public required string CustomerName { get; init; }

    public required string JobTitle { get; init; }

    /// <summary>The stored total, with tax.</summary>
    public required decimal Total { get; init; }

    /// <summary>The account email of the Provider who owns the Invoice (not the Company profile email).</summary>
    public required string To { get; init; }

    public override string ToString() => $"{nameof(InvoiceAnswerEmailData)} {{ {nameof(EventId)} = {EventId}, {nameof(InvoiceId)} = {InvoiceId} }}";
}