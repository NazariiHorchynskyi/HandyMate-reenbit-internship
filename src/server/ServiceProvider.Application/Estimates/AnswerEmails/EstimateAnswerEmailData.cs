using ServiceProvider.Domain.Estimates;

namespace ServiceProvider.Application.Estimates.AnswerEmails;

/// <summary>
/// Everything the email of one Customer answer needs (Design Note 4.10-T1, decision 6): the event's type, day and comment, the
/// Estimate as saved, the Job's title and the owner's account email. Holds the comment, the Customer name and the address:
/// <see cref="ToString"/> prints only the ids, so it never reaches a log.
/// </summary>
public sealed class EstimateAnswerEmailData
{
    public required Guid EventId { get; init; }

    public required Guid EstimateId { get; init; }

    public required EstimateEventType Type { get; init; }

    /// <summary>The day of the answer in the Provider's time zone, as the event recorded it.</summary>
    public required DateOnly On { get; init; }

    /// <summary>The Customer's comment of a rejection, the event's copy; null for an approval.</summary>
    public string? Comment { get; init; }

    public required string Number { get; init; }

    /// <summary>The Customer's name copied on the Estimate.</summary>
    public required string CustomerName { get; init; }

    public required string JobTitle { get; init; }

    /// <summary>The stored total, with tax.</summary>
    public required decimal Total { get; init; }

    /// <summary>The account email of the Provider who owns the Estimate (not the Company profile email).</summary>
    public required string To { get; init; }

    public override string ToString() => $"{nameof(EstimateAnswerEmailData)} {{ {nameof(EventId)} = {EventId}, {nameof(EstimateId)} = {EstimateId} }}";
}