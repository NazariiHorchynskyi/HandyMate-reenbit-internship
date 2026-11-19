namespace ServiceProvider.Application.CatalogItems;

/// <summary>How a catalog item create or edit ended.</summary>
public enum CatalogItemChangeStatus
{
    /// <summary>The item is saved.</summary>
    Saved,

    /// <summary>The input breaks a rule; nothing was loaded or saved.</summary>
    Invalid,

    /// <summary>The id does not exist or is another Provider's; the two are never told apart.</summary>
    NotFound,

    /// <summary>The item was changed by another save after the client read it; the client reloads it.</summary>
    ChangedElsewhere,
}