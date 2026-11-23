namespace ServiceProvider.Application.Customers.ListCustomers;

/// <summary>
/// Lists the signed-in Provider's Customers for the Customers tab (Story 2.2) or the Archived customers screen
/// (Story 2.3, Design Note 2.3-T5). No search or paging parameters: search runs in the browser over these rows
/// (Design Note 2.2-T2).
/// </summary>
/// <param name="Archived">False for the active Customers only, true for the archived Customers only.</param>
public sealed record ListCustomersQuery(bool Archived);