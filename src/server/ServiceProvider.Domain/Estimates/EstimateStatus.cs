namespace ServiceProvider.Domain.Estimates;

// The summary stays on one line on purpose: a line break in it reaches openapi.json as \r\n on Windows and \n on Linux, so the committed file would never match the CI build.
/// <summary>The status of an Estimate (Story 4.1): a new one is Draft; Approved and NotApproved come with the Customer's answer (Epic 4); Canceled comes with its Job.</summary>
public enum EstimateStatus
{
    /// <summary>The Estimate is being prepared; every new one starts here.</summary>
    Draft,

    /// <summary>The Customer approved it (Story 4.6).</summary>
    Approved,

    /// <summary>The Customer rejected it (Story 4.6).</summary>
    NotApproved,

    /// <summary>Its Job was canceled; <see cref="Jobs.Job.MoveToActive"/> brings it back to <see cref="Draft"/>.</summary>
    Canceled,
}