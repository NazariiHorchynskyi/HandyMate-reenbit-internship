using Microsoft.EntityFrameworkCore;

using ServiceProvider.Application.Jobs;

namespace ServiceProvider.Infrastructure.Persistence;

/// <summary>
/// Whether a Job has an Invoice (Story 5.2, Design Note 5.2-T1): one small query through the isolation filter, so another
/// Provider's Invoice is never seen. It replaces the reader of Story 4.5 that answered false until Invoices existed.
/// </summary>
internal sealed class JobInvoiceReader(AppDbContext dbContext) : IJobInvoiceReader
{
    public Task<bool> HasInvoiceAsync(Guid jobId, CancellationToken cancellationToken) =>
        dbContext.Invoices.AnyAsync(invoice => invoice.JobId == jobId, cancellationToken);
}