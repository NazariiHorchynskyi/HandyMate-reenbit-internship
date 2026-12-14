using ServiceProvider.Application.AnswerEmails;

namespace ServiceProvider.Infrastructure.Persistence;

/// <summary>
/// The Customer's answer events of Invoices as an outbox of emails (Stories 5.9 and 5.10, Design Note 5.10/5.11-T1, decision 9), the
/// twin of <see cref="EstimateAnswerEmailOutbox"/> over <c>InvoiceEvents</c>. <b>It bypasses the Provider isolation:</b> it reads
/// with <c>IgnoreQueryFilters</c>, every join matched on the event's own <c>ProviderId</c>, and it writes only the four email
/// columns of one event by id in fixed SQL statements that the save guard doesn't see. Never write a business column here.
/// </summary>
internal sealed class InvoiceAnswerEmailOutbox(AppDbContext dbContext) : IAnswerEmailOutbox
{
    private readonly AppDbContext _dbContext = dbContext;

    public AnswerEmailKind Kind => AnswerEmailKind.Invoice;

    public Task<IReadOnlyList<ClaimedAnswerEvent>> ClaimDueAsync(DateTimeOffset utcNow, CancellationToken cancellationToken) =>
        throw new NotImplementedException("Story 5.10: InvoiceAnswerEmailOutbox.ClaimDueAsync.");

    public Task<AnswerEmailToSend?> FindAsync(Guid eventId, CancellationToken cancellationToken) =>
        throw new NotImplementedException("Story 5.10: InvoiceAnswerEmailOutbox.FindAsync.");

    public Task MarkSentAsync(ClaimedAnswerEvent claimed, DateTimeOffset utcNow, CancellationToken cancellationToken) =>
        throw new NotImplementedException("Story 5.10: InvoiceAnswerEmailOutbox.MarkSentAsync.");

    public Task MarkRetryAsync(ClaimedAnswerEvent claimed, DateTimeOffset dueAt, CancellationToken cancellationToken) =>
        throw new NotImplementedException("Story 5.10: InvoiceAnswerEmailOutbox.MarkRetryAsync.");

    public Task MarkFailedAsync(ClaimedAnswerEvent claimed, DateTimeOffset utcNow, CancellationToken cancellationToken) =>
        throw new NotImplementedException("Story 5.10: InvoiceAnswerEmailOutbox.MarkFailedAsync.");
}