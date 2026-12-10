namespace ServiceProvider.Application.Estimates.AnswerEmails;

/// <summary>An event claimed for one try of its email: the try number is the token of every mark.</summary>
public sealed record ClaimedEstimateEvent(Guid EventId, int Attempt);

/// <summary>
/// Port: the Customer answer events as an outbox of emails (Design Note 4.10-T1, decisions 2, 3 and 5). Implemented in
/// Infrastructure over <c>EstimateEvents</c>, across every Provider, with no signed-in Provider.
/// </summary>
public interface IEstimateAnswerEmailOutbox
{
    /// <summary>
    /// Claims up to <see cref="EstimateAnswerEmailPolicy.BatchSize"/> due events, oldest first, for one try each: raises their
    /// try count and holds them for <see cref="EstimateAnswerEmailPolicy.Lease"/>. An event claimed by another worker whose
    /// lease still runs, sent, given up, or with <see cref="EstimateAnswerEmailPolicy.MaxTries"/> tries, is never claimed.
    /// </summary>
    Task<IReadOnlyList<ClaimedEstimateEvent>> ClaimDueAsync(DateTimeOffset utcNow, CancellationToken cancellationToken);

    /// <summary>Reads the email's data; null when the event (with its Estimate) is gone.</summary>
    Task<EstimateAnswerEmailData?> FindAsync(Guid eventId, CancellationToken cancellationToken);

    /// <summary>The provider accepted the email: the event is never claimed again. A stale try changes nothing.</summary>
    Task MarkSentAsync(ClaimedEstimateEvent claimed, DateTimeOffset utcNow, CancellationToken cancellationToken);

    /// <summary>The try failed: the event is due again at <paramref name="dueAt"/>. A stale try changes nothing.</summary>
    Task MarkRetryAsync(ClaimedEstimateEvent claimed, DateTimeOffset dueAt, CancellationToken cancellationToken);

    /// <summary>The last try failed: the event is never claimed again. A stale try changes nothing.</summary>
    Task MarkFailedAsync(ClaimedEstimateEvent claimed, DateTimeOffset utcNow, CancellationToken cancellationToken);
}