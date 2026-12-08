using ServiceProvider.Domain.Providers;

namespace ServiceProvider.Domain.Estimates;

/// <summary>
/// The record of the Customer's answer to an Estimate (Design Note 4.8-T1, decision 2), written in the same save as the answer.
/// The answer's own fields never change; its email delivery state lives in shadow columns that only
/// <c>EstimateAnswerEmailOutbox</c> updates (Design Note 4.10-T1). The Draft Invoice (Story 5.1) may read it later. Made only by
/// <see cref="Estimate.Approve"/> and <see cref="Estimate.Reject"/>.
/// </summary>
public sealed class EstimateEvent : IProviderOwned
{
    // Used by EF Core to materialize rows; the Domain uses For.
    private EstimateEvent()
    {
    }

    public Guid Id { get; private set; }

    /// <summary>The Provider of the Estimate.</summary>
    public Guid ProviderId { get; private set; }

    public Guid EstimateId { get; private set; }

    public EstimateEventType Type { get; private set; }

    /// <summary>When it happened, with a zero offset.</summary>
    public DateTimeOffset OccurredAt { get; private set; }

    /// <summary>The day it happened, in the Provider's time zone (the same day as on the Estimate).</summary>
    public DateOnly On { get; private set; }

    /// <summary>The Customer's comment of a rejection, as stored on the Estimate; null for an approval.</summary>
    public string? Comment { get; private set; }

    internal static EstimateEvent For(Estimate estimate, EstimateEventType type, DateTimeOffset utcNow, DateOnly on, string? comment)
    {
        ArgumentNullException.ThrowIfNull(estimate);

        return new EstimateEvent
        {
            // A version 7 GUID, made from the time of the answer.
            Id = Guid.CreateVersion7(utcNow),
            ProviderId = estimate.ProviderId,
            EstimateId = estimate.Id,
            Type = type,
            OccurredAt = utcNow,
            On = on,
            Comment = comment,
        };
    }
}