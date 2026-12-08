using ServiceProvider.Application.Jobs;

namespace ServiceProvider.Infrastructure.Persistence;

/// <summary>
/// No Job has an Invoice yet (Design Note 4.5-T1, decision A2): Invoices come in Epic 5, which replaces this class with
/// a real query through the isolation filter. Until then an Estimate is never refused for an Invoice.
/// </summary>
internal sealed class NoJobInvoiceReader : IJobInvoiceReader
{
    public Task<bool> HasInvoiceAsync(Guid jobId, CancellationToken cancellationToken) => Task.FromResult(false);
}