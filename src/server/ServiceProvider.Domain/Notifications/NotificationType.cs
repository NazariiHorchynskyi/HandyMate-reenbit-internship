namespace ServiceProvider.Domain.Notifications;

/// <summary>
/// What a <see cref="Notification"/> tells the Provider about (Story 6.7, Design Note 6.7-T1, decision 9). Its own enum: the
/// Domain cannot see the email's <c>CustomerActionKind</c>, so <c>EstimateEventType.EstimateNotApproved</c> is mapped to
/// <see cref="EstimateRejected"/>. Stored by name; the database <c>CHECK CK_Notifications_Type</c> allows only these names.
/// </summary>
public enum NotificationType
{
    /// <summary>The Customer approved an Estimate from the link (Story 4.8).</summary>
    EstimateApproved,

    /// <summary>The Customer did not approve an Estimate from the link, with a comment (Story 4.9).</summary>
    EstimateRejected,

    /// <summary>The Customer rejected an Invoice from the link, with a comment (Story 5.10).</summary>
    InvoiceRejected,

    /// <summary>The Customer paid an Invoice from the link (Story 5.9).</summary>
    InvoicePaid,
}