namespace ServiceProvider.Application.Customers.ListCustomers;

/// <summary>
/// The Customer list (Story 2.2) with the number of archived Customers (Story 2.3, Design Note 2.3-T5), so the
/// Customers tab can show "Archived (N)" from the same answer.
/// </summary>
/// <param name="Items">The active or the archived rows, as asked, ordered by name and then by id; empty when there are none.</param>
/// <param name="ArchivedCount">How many Customers of the Provider are archived, whichever rows were asked for.</param>
public sealed record CustomerList(IReadOnlyList<CustomerListItem> Items, int ArchivedCount);