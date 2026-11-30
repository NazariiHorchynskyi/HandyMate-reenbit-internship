namespace ServiceProvider.Domain.Jobs;

/// <summary>
/// The Job rules a status change can break (Story 3.5, Design Note 3.5-T1a, decision B1). The Application handler turns each
/// one into an error code.
/// </summary>
public enum JobStatusRule
{
    /// <summary>The Job is Completed, so it cannot be canceled (the Provider's cancel).</summary>
    CompletedLocked,

    /// <summary>The Job is already Canceled, so it cannot be canceled again.</summary>
    AlreadyCanceled,

    /// <summary>The Job is not Canceled, so it cannot be moved to Active.</summary>
    NotCanceled,

    /// <summary>The Job is not Active, so it cannot be completed (Epic 8 calls <see cref="Job.Complete"/> directly).</summary>
    NotActive,
}