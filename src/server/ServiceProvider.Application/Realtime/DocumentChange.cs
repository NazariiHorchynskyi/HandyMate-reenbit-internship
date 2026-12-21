namespace ServiceProvider.Application.Realtime;

/// <summary>
/// What happened to an Estimate or an Invoice (Story 6.7, live updates T3): the <c>change</c> of <c>DocumentChanged</c>, sent by its
/// name. Kept equal to <c>DocumentChangeName</c> in the client's <c>realtime-contract.ts</c>.
/// </summary>
public enum DocumentChange
{
    /// <summary>Made: Create estimate, Create invoice, Create invoice from estimate, or the Invoice an approval made.</summary>
    Created,

    /// <summary>The Provider's edit.</summary>
    Edited,

    /// <summary>Generate link saved a link; the version stays (a link does not change the document).</summary>
    LinkGenerated,

    /// <summary>The Customer approved the Estimate.</summary>
    Approved,

    /// <summary>The Customer rejected the Estimate or the Invoice.</summary>
    Rejected,

    /// <summary>The Customer paid the Invoice.</summary>
    Paid,

    /// <summary>The Provider's Paid in cash.</summary>
    PaidInCash,

    /// <summary>Canceled with its Job.</summary>
    Canceled,

    /// <summary>Back with its Job moved to Active.</summary>
    MovedToActive,

    /// <summary>The Provider's revise.</summary>
    Revised,

    /// <summary>Deleted, alone or with its Job; no version.</summary>
    Deleted,
}