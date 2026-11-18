namespace ServiceProvider.Application.Customers.ListCustomers;

/// <summary>
/// Lists the signed-in Provider's Customers for the Customers tab (Story 2.2). No search, paging or archive parameters:
/// search runs in the browser over these rows (Design Note 2.2-T2).
/// </summary>
public sealed record ListCustomersQuery;