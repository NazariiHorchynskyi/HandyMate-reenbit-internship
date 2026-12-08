namespace ServiceProvider.Domain.Estimates;

/// <summary>What happened to an Estimate that an <see cref="EstimateEvent"/> records (Design Note 4.8-T1, decision 2).</summary>
public enum EstimateEventType
{
    /// <summary>The Customer approved the Estimate from the link (Story 4.8).</summary>
    EstimateApproved,

    /// <summary>The Customer did not approve (rejected) the Estimate from the link, with a comment (Story 4.9).</summary>
    EstimateNotApproved,
}