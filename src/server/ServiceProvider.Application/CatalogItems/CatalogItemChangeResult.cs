namespace ServiceProvider.Application.CatalogItems;

/// <summary>
/// Outcome of a catalog item create or edit: the saved item, field errors, not found (a missing or another Provider's
/// id), or changed elsewhere (the version is out of date). Expected outcomes, not exceptions; the API maps each one to a
/// response.
/// </summary>
public sealed class CatalogItemChangeResult
{
    private CatalogItemChangeResult(CatalogItemChangeStatus status, CatalogItemDetails? item, IReadOnlyList<CatalogItemError> errors)
    {
        Status = status;
        Item = item;
        Errors = errors;
    }

    public CatalogItemChangeStatus Status { get; }

    /// <summary>The saved item; set only when <see cref="Status"/> is <see cref="CatalogItemChangeStatus.Saved"/>.</summary>
    public CatalogItemDetails? Item { get; }

    /// <summary>Every field error; set only when <see cref="Status"/> is <see cref="CatalogItemChangeStatus.Invalid"/>.</summary>
    public IReadOnlyList<CatalogItemError> Errors { get; }

    public static CatalogItemChangeResult Saved(CatalogItemDetails item) => new(CatalogItemChangeStatus.Saved, item, []);

    public static CatalogItemChangeResult Invalid(IReadOnlyList<CatalogItemError> errors) => new(CatalogItemChangeStatus.Invalid, null, errors);

    public static CatalogItemChangeResult NotFound() => new(CatalogItemChangeStatus.NotFound, null, []);

    public static CatalogItemChangeResult ChangedElsewhere() => new(CatalogItemChangeStatus.ChangedElsewhere, null, []);
}