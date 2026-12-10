namespace ServiceProvider.Domain.Estimates;

/// <summary>
/// The Estimate rules that editing or deleting an Estimate can break (Story 4.4, Design Note 4.4-T1). The Application
/// handler turns each one into an error code on <c>id</c>.
/// </summary>
public enum EstimateRule
{
    /// <summary>The Estimate is not a Draft (Approved, Not approved or Canceled), so it can be neither edited nor deleted.</summary>
    NotDraft,

    /// <summary>The Customer already answered the Estimate (Approved or Not approved), so it can't be answered again (Story 4.8, Design Note 4.8-T1).</summary>
    AlreadyAnswered,

    /// <summary>The Estimate is not Not approved (a Draft, Approved or Canceled), so it can't be revised (Story 4.11, Design Note 4.11-T1).</summary>
    NotRevisable,

    /// <summary>The Estimate's Job has an Invoice, so the Estimate can be neither edited, deleted nor revised (Story 5.1, Design Note 5.1-T1).</summary>
    Invoiced,
}