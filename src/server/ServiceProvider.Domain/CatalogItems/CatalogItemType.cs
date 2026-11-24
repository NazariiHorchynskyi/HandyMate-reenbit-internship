namespace ServiceProvider.Domain.CatalogItems;

/// <summary>What a catalog item is (Story 2.4): the S or M badge in My Items. Required, no default.</summary>
public enum CatalogItemType
{
    /// <summary>Work the Provider does, e.g. "AC repair".</summary>
    Service,

    /// <summary>A material or part the Provider supplies, e.g. "#2 filter".</summary>
    Material,
}