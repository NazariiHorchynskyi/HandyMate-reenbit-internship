namespace ServiceProvider.Application.Email;

/// <summary>
/// Everything the email of one Customer answer needs (Story 6.6, Design Note 6.6-T1): what the Customer did, the day and comment of
/// the event, the document as saved, the Job's title and link and the owner's account email. Holds the
/// comment, the Customer name and the address: <see cref="ToString"/> prints only the ids, so it never reaches a log.
/// </summary>
public sealed class CustomerActionEmailData
{
    public required Guid EventId { get; init; }

    /// <summary>The Estimate or the Invoice the Customer answered.</summary>
    public required Guid DocumentId { get; init; }

    public required CustomerActionKind Kind { get; init; }

    /// <summary>The day of the answer in the Provider's time zone, as the event recorded it.</summary>
    public required DateOnly On { get; init; }

    /// <summary>The Customer's comment of a rejection, the event's copy; null for an approval and a payment.</summary>
    public string? Comment { get; init; }

    public required string Number { get; init; }

    /// <summary>The Customer's name copied on the document.</summary>
    public required string CustomerName { get; init; }

    public required string JobTitle { get; init; }

    /// <summary>The stored total, with tax.</summary>
    public required decimal Total { get; init; }

    /// <summary>The page of the Job in the client: <c>{Client:BaseUrl}/jobs/{jobId}</c>, no token.</summary>
    public required Uri JobLink { get; init; }

    /// <summary>The account email of the Provider who owns the document (not the Company profile email).</summary>
    public required string To { get; init; }

    public override string ToString() => $"{nameof(CustomerActionEmailData)} {{ {nameof(EventId)} = {EventId}, {nameof(DocumentId)} = {DocumentId} }}";
}