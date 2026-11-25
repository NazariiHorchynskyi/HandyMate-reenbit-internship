namespace ServiceProvider.Domain.CatalogItems;

/// <summary>Whether sales tax applies to a catalog item (Story 2.4). Required, no default.</summary>
public enum TaxStatus
{
    /// <summary>The Provider's tax rate applies.</summary>
    Taxable,

    /// <summary>No tax applies.</summary>
    NotTaxable,
}