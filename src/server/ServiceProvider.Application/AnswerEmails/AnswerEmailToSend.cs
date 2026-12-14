using ServiceProvider.Application.Email;

namespace ServiceProvider.Application.AnswerEmails;

/// <summary>
/// The finished email of one answer event, as an outbox reads and builds it (Design Note 5.10/5.11-T1, decision 9): the event, the
/// Estimate or Invoice it is about, and the message. The message holds the comment, the Customer name and the address:
/// <see cref="ToString"/> prints only the ids, so it never reaches a log.
/// </summary>
public sealed class AnswerEmailToSend
{
    public required Guid EventId { get; init; }

    /// <summary>The id of the Estimate or Invoice the event is about.</summary>
    public required Guid DocumentId { get; init; }

    public required EmailMessage Message { get; init; }

    public override string ToString() => $"{nameof(AnswerEmailToSend)} {{ {nameof(EventId)} = {EventId}, {nameof(DocumentId)} = {DocumentId} }}";
}