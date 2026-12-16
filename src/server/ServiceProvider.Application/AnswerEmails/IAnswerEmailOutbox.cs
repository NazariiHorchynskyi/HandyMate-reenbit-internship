namespace ServiceProvider.Application.AnswerEmails;

/// <summary>What an outbox sends emails about: the Estimate's answers or the Invoice's. It chooses the log names of a pass.</summary>
public enum AnswerEmailKind
{
    /// <summary>The Customer approved or rejected an Estimate (Story 4.10).</summary>
    Estimate = 0,

    /// <summary>The Customer rejected or paid an Invoice (Stories 5.9 and 5.10).</summary>
    Invoice = 1,
}

/// <summary>An event claimed for one try of its email: the try number is the token of every mark.</summary>
public sealed record ClaimedAnswerEvent(Guid EventId, int Attempt);

/// <summary>
/// Port: the Customer answer events of one kind as an outbox of emails (Design Notes 4.10-T1 and 5.10/5.11-T1). Implemented in
/// Infrastructure over <c>EstimateEvents</c> and over <c>InvoiceEvents</c>, one class each, across every Provider, with no
/// signed-in Provider.
/// </summary>
public interface IAnswerEmailOutbox
{
    /// <summary>The kind of document whose events this outbox sends.</summary>
    AnswerEmailKind Kind { get; }

    /// <summary>
    /// Claims up to <see cref="AnswerEmailPolicy.BatchSize"/> due events, oldest first, for one try each: raises their
    /// try count and holds them for <see cref="AnswerEmailPolicy.Lease"/>. An event claimed by another worker whose
    /// lease still runs, sent, given up, or with <see cref="AnswerEmailPolicy.MaxTries"/> tries, is never claimed.
    /// </summary>
    Task<IReadOnlyList<ClaimedAnswerEvent>> ClaimDueAsync(DateTimeOffset utcNow, CancellationToken cancellationToken);

    /// <summary>Reads the event's data and builds its email; null when the event (with its document) is gone.</summary>
    Task<AnswerEmailToSend?> FindAsync(Guid eventId, CancellationToken cancellationToken);

    /// <summary>The provider accepted the email: the event is never claimed again. A stale try changes nothing.</summary>
    Task MarkSentAsync(ClaimedAnswerEvent claimed, DateTimeOffset utcNow, CancellationToken cancellationToken);

    /// <summary>The try failed: the event is due again at <paramref name="dueAt"/>. A stale try changes nothing.</summary>
    Task MarkRetryAsync(ClaimedAnswerEvent claimed, DateTimeOffset dueAt, CancellationToken cancellationToken);

    /// <summary>The last try failed: the event is never claimed again. A stale try changes nothing.</summary>
    Task MarkFailedAsync(ClaimedAnswerEvent claimed, DateTimeOffset utcNow, CancellationToken cancellationToken);
}