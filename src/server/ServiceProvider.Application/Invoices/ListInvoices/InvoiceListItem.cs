using System.Text;

using ServiceProvider.Domain.Invoices;

namespace ServiceProvider.Application.Invoices.ListInvoices;

/// <summary>
/// One row of the Invoices list (Story 5.5, Design Note 5.5-T1): what the Invoices tab shows and searches. No Line items.
/// </summary>
/// <param name="Id">The Invoice id.</param>
/// <param name="Number">The number in the Provider's sequence, e.g. <c>I-0001</c>.</param>
/// <param name="Status">The Invoice's status.</param>
/// <param name="CreatedOn">The day the Invoice was made, in the Provider's time zone.</param>
/// <param name="Total">The stored total, tax included.</param>
/// <param name="JobId">The Job the Invoice belongs to.</param>
/// <param name="JobTitle">The Job's description, chosen as the name.</param>
/// <param name="CustomerName">The Customer's name: the current one while the Invoice is open, its own copy once closed (BUG-054).</param>
/// <param name="Address">The Job's address, chosen as the name; null when none.</param>
public sealed record InvoiceListItem(
    Guid Id,
    string Number,
    InvoiceStatus Status,
    DateOnly CreatedOn,
    decimal Total,
    Guid JobId,
    string JobTitle,
    string CustomerName,
    string? Address)
{
    // ToString() shows the id only: the rest is personal data, and an accidental log must not carry it.
    private bool PrintMembers(StringBuilder builder)
    {
        builder.Append("Id = ").Append(Id);
        return true;
    }
}