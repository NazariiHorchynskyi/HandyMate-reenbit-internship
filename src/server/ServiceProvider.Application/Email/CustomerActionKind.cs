namespace ServiceProvider.Application.Email;

/// <summary>What the Customer did, for the email to the Provider (Story 6.6): one value for each answer that sends an email.</summary>
public enum CustomerActionKind
{
    /// <summary>The Customer approved an Estimate.</summary>
    EstimateApproved,

    /// <summary>The Customer rejected an Estimate (a NotApproved one) and asked for a change.</summary>
    EstimateRejected,

    /// <summary>The Customer rejected an Invoice and asked for a change.</summary>
    InvoiceRejected,

    /// <summary>The Customer paid an Invoice.</summary>
    InvoicePaid,
}