using Microsoft.EntityFrameworkCore;

using ServiceProvider.Application.AnswerEmails;
using ServiceProvider.Application.Email;
using ServiceProvider.Application.Jobs;

namespace ServiceProvider.Infrastructure.Persistence;

/// <summary>
/// The Customer's answer events of Invoices as an outbox of emails (Stories 5.9 and 5.10, Design Note 5.10/5.11-T1, decision 9), the
/// twin of <see cref="EstimateAnswerEmailOutbox"/> over <c>InvoiceEvents</c>. <b>It bypasses the Provider isolation:</b> it reads
/// with <c>IgnoreQueryFilters</c>, every join matched on the event's own <c>ProviderId</c>, and it writes only the four email
/// columns of one event by id in fixed SQL statements that the save guard doesn't see. Never write a business column here.
/// </summary>
internal sealed class InvoiceAnswerEmailOutbox(AppDbContext dbContext, IJobLinkBuilder jobLinks) : IAnswerEmailOutbox
{
    // The link to the Job for the email (Story 6.6): used by the build, not by the stub.
    internal IJobLinkBuilder JobLinks { get; } = jobLinks;

    public AnswerEmailKind Kind => AnswerEmailKind.Invoice;

    public async Task<IReadOnlyList<ClaimedAnswerEvent>> ClaimDueAsync(DateTimeOffset utcNow, CancellationToken cancellationToken)
    {
        var leaseEnd = utcNow.Add(AnswerEmailPolicy.Lease);

        // One statement: the rows another worker holds are skipped (READPAST), not waited for, and the ones taken here are held
        // by the lease in the same update, so two workers never claim the same event.
        var rows = await dbContext.Database
            .SqlQuery<ClaimedRow>($"""
                WITH due AS (
                    SELECT TOP ({AnswerEmailPolicy.BatchSize}) Id, OccurredAt, EmailAttempts, EmailDueAt
                    FROM InvoiceEvents WITH (UPDLOCK, READPAST, ROWLOCK)
                    WHERE EmailSentAt IS NULL
                      AND EmailFailedAt IS NULL
                      AND EmailAttempts < {AnswerEmailPolicy.MaxTries}
                      AND (EmailDueAt IS NULL OR EmailDueAt <= {utcNow})
                    ORDER BY OccurredAt
                )
                UPDATE due
                SET EmailAttempts = EmailAttempts + 1, EmailDueAt = {leaseEnd}
                OUTPUT inserted.Id, inserted.EmailAttempts, inserted.OccurredAt
                """)
            .ToListAsync(cancellationToken);

        // OUTPUT has no order of its own.
        return [.. rows.OrderBy(row => row.OccurredAt).ThenBy(row => row.Id).Select(row => new ClaimedAnswerEvent(row.Id, row.EmailAttempts))];
    }

    public async Task<AnswerEmailToSend?> FindAsync(Guid eventId, CancellationToken cancellationToken)
    {
        // Nobody is signed in, so the isolation filter is ignored; every join matches the event's own Provider instead, and the
        // address is the account email of that Provider's user (never the Company profile email).
        var data = await (
            from answer in dbContext.InvoiceEvents.IgnoreQueryFilters([AppDbContext.ProviderIsolationFilter]).AsNoTracking()
            join invoice in dbContext.Invoices.IgnoreQueryFilters([AppDbContext.ProviderIsolationFilter]).AsNoTracking()
                on answer.InvoiceId equals invoice.Id
            join job in dbContext.Jobs.IgnoreQueryFilters([AppDbContext.ProviderIsolationFilter]).AsNoTracking()
                on invoice.JobId equals job.Id
            join provider in dbContext.Providers.IgnoreQueryFilters([AppDbContext.ProviderIsolationFilter]).AsNoTracking()
                on answer.ProviderId equals provider.Id
            join user in dbContext.Users.AsNoTracking() on provider.UserId equals user.Id
            where answer.Id == eventId
                && invoice.ProviderId == answer.ProviderId
                && job.ProviderId == answer.ProviderId
                && user.Email != null
            select new InvoiceAnswerEmailData
            {
                EventId = answer.Id,
                InvoiceId = invoice.Id,
                Type = answer.Type,
                On = answer.On,
                Comment = answer.Comment,
                Number = invoice.Number,
                CustomerName = invoice.CustomerName,
                JobTitle = job.Description,
                Total = invoice.Total,
                To = user.Email!,
            })
            .SingleOrDefaultAsync(cancellationToken);

        return data is null
            ? null
            : new AnswerEmailToSend { EventId = data.EventId, DocumentId = data.InvoiceId, Message = InvoiceAnswerEmail.Create(data) };
    }

    public async Task MarkSentAsync(ClaimedAnswerEvent claimed, DateTimeOffset utcNow, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(claimed);

        await dbContext.Database.ExecuteSqlAsync($"""
            UPDATE InvoiceEvents SET EmailSentAt = {utcNow}
            WHERE Id = {claimed.EventId} AND EmailAttempts = {claimed.Attempt} AND EmailSentAt IS NULL AND EmailFailedAt IS NULL
            """, cancellationToken);
    }

    public async Task MarkRetryAsync(ClaimedAnswerEvent claimed, DateTimeOffset dueAt, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(claimed);

        await dbContext.Database.ExecuteSqlAsync($"""
            UPDATE InvoiceEvents SET EmailDueAt = {dueAt}
            WHERE Id = {claimed.EventId} AND EmailAttempts = {claimed.Attempt} AND EmailSentAt IS NULL AND EmailFailedAt IS NULL
            """, cancellationToken);
    }

    public async Task MarkFailedAsync(ClaimedAnswerEvent claimed, DateTimeOffset utcNow, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(claimed);

        await dbContext.Database.ExecuteSqlAsync($"""
            UPDATE InvoiceEvents SET EmailFailedAt = {utcNow}
            WHERE Id = {claimed.EventId} AND EmailAttempts = {claimed.Attempt} AND EmailSentAt IS NULL AND EmailFailedAt IS NULL
            """, cancellationToken);
    }

    // The row the claim returns; settable properties, so EF Core can read it from raw SQL.
    private sealed class ClaimedRow
    {
        public Guid Id { get; set; }

        public int EmailAttempts { get; set; }

        public DateTimeOffset OccurredAt { get; set; }
    }
}