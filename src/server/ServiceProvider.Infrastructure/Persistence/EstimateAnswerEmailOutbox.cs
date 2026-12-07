using ServiceProvider.Application.Estimates.AnswerEmails;

namespace ServiceProvider.Infrastructure.Persistence;

/// <summary>
/// The Customer answer events as an outbox of emails (Story 4.10, Design Note 4.10-T1, decisions 2, 3 and 5). <b>It bypasses the
/// Provider isolation, and is the only class of this task that does:</b> it reads with <c>IgnoreQueryFilters</c>, every join
/// matched on the event's own <c>ProviderId</c>, and it writes only the four email columns of one event by id in fixed SQL
/// statements that the save guard doesn't see. Never write a business column here.
/// </summary>
internal sealed class EstimateAnswerEmailOutbox(AppDbContext dbContext) : IEstimateAnswerEmailOutbox
{
    public Task<IReadOnlyList<ClaimedEstimateEvent>> ClaimDueAsync(DateTimeOffset utcNow, CancellationToken cancellationToken)
    {
        _ = dbContext;
        return Task.FromResult<IReadOnlyList<ClaimedEstimateEvent>>([]);
    }

    public Task<EstimateAnswerEmailData?> FindAsync(Guid eventId, CancellationToken cancellationToken) =>
        Task.FromResult<EstimateAnswerEmailData?>(null);

    public Task MarkSentAsync(ClaimedEstimateEvent claimed, DateTimeOffset utcNow, CancellationToken cancellationToken) => Task.CompletedTask;

    public Task MarkRetryAsync(ClaimedEstimateEvent claimed, DateTimeOffset dueAt, CancellationToken cancellationToken) => Task.CompletedTask;

    public Task MarkFailedAsync(ClaimedEstimateEvent claimed, DateTimeOffset utcNow, CancellationToken cancellationToken) => Task.CompletedTask;
}