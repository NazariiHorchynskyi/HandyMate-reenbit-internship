namespace ServiceProvider.Application.Invoices.ListInvoices;

/// <summary>
/// Lists every Invoice of the signed-in Provider for the Invoices tab (Story 5.5, Design Note 5.5-T1). No search or
/// paging parameters: the client builds the groups and the search over these rows.
/// </summary>
public sealed record ListInvoicesQuery;