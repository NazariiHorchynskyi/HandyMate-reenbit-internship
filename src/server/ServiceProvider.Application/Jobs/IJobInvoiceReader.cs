namespace ServiceProvider.Application.Jobs;

/// <summary>
/// Tells whether a Job has an Invoice (Story 4.5, Design Note 4.5-T1, decision A2): a Job with an Invoice takes no new
/// Estimate. Call it only with the id of a Job already read through the isolation filter; Epic 5's real query must go
/// through the filter too.
/// </summary>
/// <remarks>
/// The check is not atomic with the Estimate save: an Invoice made between the check and the save would not be seen. No
/// Job has an Invoice before Epic 5, so this can't happen yet. Epic 5 must close the gap, for example by making Invoice
/// creation take the Provider's number the way <c>Estimate.Create</c> does (<c>TakeNextEstimateNumber</c> raises
/// <c>Provider.Version</c>), so concurrent creates conflict and the loser is <c>resource.changed_elsewhere</c>, or by
/// checking again inside the save.
/// </remarks>
public interface IJobInvoiceReader
{
    /// <summary>True when the Job <paramref name="jobId"/> has an Invoice.</summary>
    Task<bool> HasInvoiceAsync(Guid jobId, CancellationToken cancellationToken);
}