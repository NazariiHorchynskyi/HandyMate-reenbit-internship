using ServiceProvider.Domain.CatalogItems;

namespace ServiceProvider.Application.CatalogItems;

/// <summary>
/// A catalog item as returned by every catalog item endpoint: the create, read and edit answers and each row of the list
/// (the list shows the same fields).
/// </summary>
/// <param name="Id">The item id.</param>
/// <param name="Name">The Item name, trimmed.</param>
/// <param name="UnitPrice">The Unit price in USD.</param>
/// <param name="Type">Service or Material.</param>
/// <param name="TaxStatus">Taxable or Not taxable.</param>
/// <param name="Version">The edit-conflict version; an edit sends it back.</param>
public sealed record CatalogItemDetails(
    Guid Id,
    string Name,
    decimal UnitPrice,
    CatalogItemType Type,
    TaxStatus TaxStatus,
    int Version)
{
    /// <summary>The details of a loaded item.</summary>
    public static CatalogItemDetails From(CatalogItem item)
    {
        ArgumentNullException.ThrowIfNull(item);

        return new CatalogItemDetails(item.Id, item.Name, item.UnitPrice, item.Type, item.TaxStatus, item.Version);
    }
}