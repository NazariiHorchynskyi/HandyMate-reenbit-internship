namespace ServiceProvider.Application.Invoices;

/// <summary>Builds the full link of an Invoice's page for the Customer (Story 5.3, Design Note 5.3-T1): <c>{Client:BaseUrl}/i/{token}</c>, built in 5.9.</summary>
public interface IInvoiceLinkBuilder
{
    /// <summary>The page the Customer opens; the address comes only from configuration, never from the request.</summary>
    Uri InvoicePageLink(string token);
}