using ServiceProvider.Domain.Providers;

namespace ServiceProvider.Domain.Notifications;

/// <summary>
/// One card of the Provider's Notifications screen (Story 6.7, Design Note 6.7-T1, decision A1): what the Customer answered,
/// written in the same save as the answer and its event. Every value is copied at creation (decision D1), so a renamed Job or a
/// deleted document never changes or empties a card; <see cref="DocumentId"/> is a plain <see cref="Guid"/> with no foreign key
/// (decision 8). The row is never deleted or trimmed: reading the list only sets <see cref="ReadAt"/> (decision 6).
/// </summary>
public sealed class Notification : IProviderOwned
{
    // Used by EF Core to materialize rows; the Application uses For.
    private Notification()
    {
    }

    public Guid Id { get; private set; }

    /// <summary>The Provider of the document the Customer answered.</summary>
    public Guid ProviderId { get; private set; }

    /// <summary>What happened.</summary>
    public NotificationType Type { get; private set; }

    /// <summary>The Estimate or the Invoice the answer was about; no foreign key, so a delete never takes the card with it.</summary>
    public Guid DocumentId { get; private set; }

    /// <summary>The document's number as it was then, e.g. <c>E-0001</c> or <c>I-0001</c>.</summary>
    public string DocumentNumber { get; private set; } = string.Empty;

    /// <summary>The Customer's name as the document copied it.</summary>
    public string CustomerName { get; private set; } = string.Empty;

    /// <summary>The Job's description as it read then (decision D1); a later rename does not change it.</summary>
    public string JobTitle { get; private set; } = string.Empty;

    /// <summary>The document's stored total, with tax: the same amount as the email of Story 6.6 (decision 10).</summary>
    public decimal Total { get; private set; }

    /// <summary>The Customer's comment of a rejection, stored whole; null for an approval or a payment.</summary>
    public string? Comment { get; private set; }

    /// <summary>When the Customer answered, with a zero offset.</summary>
    public DateTimeOffset OccurredAt { get; private set; }

    /// <summary>
    /// When the Provider read the card; null while it is unread. Set only by the read of the list, in one
    /// <c>ExecuteUpdate</c> over every unread row, then read back by that time (decision C1).
    /// </summary>
    public DateTimeOffset? ReadAt { get; private set; }

    /// <summary>
    /// One notification of an answer, with every value copied. Built inside the answer's retry loop, so only the save that
    /// succeeds writes a row.
    /// </summary>
    /// <param name="providerId">The Provider of the document.</param>
    /// <param name="type">What happened.</param>
    /// <param name="documentId">The Estimate's or the Invoice's id.</param>
    /// <param name="documentNumber">The document's number.</param>
    /// <param name="customerName">The Customer's name as the document copied it.</param>
    /// <param name="jobTitle">The Job's description as it reads now.</param>
    /// <param name="total">The document's stored total, with tax.</param>
    /// <param name="comment">The Customer's comment of a rejection; null otherwise.</param>
    /// <param name="occurredAt">When the Customer answered.</param>
    public static Notification For(
        Guid providerId,
        NotificationType type,
        Guid documentId,
        string documentNumber,
        string customerName,
        string jobTitle,
        decimal total,
        string? comment,
        DateTimeOffset occurredAt)
    {
        ArgumentOutOfRangeException.ThrowIfEqual(providerId, Guid.Empty);
        ArgumentException.ThrowIfNullOrWhiteSpace(documentNumber);
        ArgumentNullException.ThrowIfNull(customerName);
        ArgumentNullException.ThrowIfNull(jobTitle);

        return new Notification
        {
            // A version 7 GUID, made from the time of the answer. Two answers of the same millisecond have no real order between
            // them: the list breaks that tie by Id, which is stable (the same order on every call) but not "newest first".
            Id = Guid.CreateVersion7(occurredAt),
            ProviderId = providerId,
            Type = type,
            DocumentId = documentId,
            DocumentNumber = documentNumber,
            CustomerName = customerName,
            JobTitle = jobTitle,
            Total = total,
            Comment = comment,
            OccurredAt = occurredAt,
        };
    }
}