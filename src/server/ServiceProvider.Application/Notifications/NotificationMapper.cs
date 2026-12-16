using ServiceProvider.Domain.Estimates;
using ServiceProvider.Domain.Invoices;
using ServiceProvider.Domain.Notifications;

namespace ServiceProvider.Application.Notifications;

/// <summary>
/// Builds the one <see cref="Notification"/> of a Customer's answer (Story 6.7, Design Note 6.7-T1, section 2, step 2) from the
/// answered document and the Job's title, with every value copied. Called inside each answer handler's retry loop, beside
/// <c>AddEvent</c>, so a retried save writes exactly one row.
/// </summary>
public static class NotificationMapper
{
    /// <summary>The notification of an Estimate answer; the comment is the Estimate's, kept only for a rejection.</summary>
    /// <param name="estimate">The Estimate the Customer answered, after the answer was applied.</param>
    /// <param name="type">The event the answer wrote.</param>
    /// <param name="jobTitle">The Job's description as it reads now.</param>
    /// <param name="occurredAt">When the Customer answered: the event's time.</param>
    /// <exception cref="ArgumentOutOfRangeException"><paramref name="type"/> is not a known event type.</exception>
    public static Notification ForEstimate(Estimate estimate, EstimateEventType type, string jobTitle, DateTimeOffset occurredAt)
    {
        ArgumentNullException.ThrowIfNull(estimate);

        var notificationType = type switch
        {
            EstimateEventType.EstimateApproved => NotificationType.EstimateApproved,

            // The Domain cannot see CustomerActionKind, so the names are mapped here (decision 9).
            EstimateEventType.EstimateNotApproved => NotificationType.EstimateRejected,
            _ => throw new ArgumentOutOfRangeException(nameof(type), type, "Unknown estimate event type."),
        };

        return Notification.For(
            estimate.ProviderId,
            notificationType,
            estimate.Id,
            estimate.Number,
            estimate.CustomerName,
            jobTitle,
            estimate.Total,
            notificationType == NotificationType.EstimateRejected ? estimate.CustomerComment : null,
            occurredAt);
    }

    /// <summary>The notification of an Invoice answer; the comment is the Invoice's, kept only for a rejection.</summary>
    /// <param name="invoice">The Invoice the Customer answered, after the answer was applied.</param>
    /// <param name="type">The event the answer wrote.</param>
    /// <param name="jobTitle">The Job's description as it reads now.</param>
    /// <param name="occurredAt">When the Customer answered: the event's time.</param>
    /// <exception cref="ArgumentOutOfRangeException"><paramref name="type"/> is not a known event type.</exception>
    public static Notification ForInvoice(Invoice invoice, InvoiceEventType type, string jobTitle, DateTimeOffset occurredAt)
    {
        ArgumentNullException.ThrowIfNull(invoice);

        var notificationType = type switch
        {
            InvoiceEventType.InvoicePaid => NotificationType.InvoicePaid,
            InvoiceEventType.InvoiceRejected => NotificationType.InvoiceRejected,
            _ => throw new ArgumentOutOfRangeException(nameof(type), type, "Unknown invoice event type."),
        };

        return Notification.For(
            invoice.ProviderId,
            notificationType,
            invoice.Id,
            invoice.Number,
            invoice.CustomerName,
            jobTitle,
            invoice.Total,
            notificationType == NotificationType.InvoiceRejected ? invoice.CustomerComment : null,
            occurredAt);
    }
}