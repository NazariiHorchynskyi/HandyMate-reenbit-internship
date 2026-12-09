namespace ServiceProvider.Application.Jobs;

/// <summary>
/// Tells whether a Job has an Invoice (Story 4.5, Design Note 4.5-T1, decision A2): a Job with an Invoice takes no new
/// Estimate. Call it only with the id of a Job already read through the isolation filter; the real query goes through the
/// filter too.
/// </summary>
/// <remarks>
/// The check is not atomic with the Estimate save, and the race is closed in the save: an Estimate and an Invoice both take a
/// number from the same Provider row (<c>TakeNextEstimateNumber</c> and <c>TakeNextInvoiceNumber</c> raise
/// <c>Provider.Version</c>), so the second save fails, and its handler reads the Job again to tell which document won (Story 5.2).
/// </remarks>
public interface IJobInvoiceReader
{
    /// <summary>True when the Job <paramref name="jobId"/> has an Invoice.</summary>
    Task<bool> HasInvoiceAsync(Guid jobId, CancellationToken cancellationToken);
}