using ServiceProvider.Domain.CatalogItems;
using ServiceProvider.Domain.Estimates;

namespace ServiceProvider.Application.Estimates;

/// <summary>The steps shared by the Estimate actions: the Line item mapping for make (Story 4.1) and edit (Story 4.4), and the save and read back for those two and Generate link (Story 4.6).</summary>
internal static class EstimateChange
{
    /// <summary>The Domain input of a validated item: every field is set.</summary>
    public static EstimateLineItemInput ToLineItem(EstimateItemInput? item) => new(
        item!.Name!,
        item.UnitPrice!.Value,
        item.Type!.Value,
        item.Taxable!.Value ? TaxStatus.Taxable : TaxStatus.NotTaxable,
        item.Quantity!.Value);

    /// <summary>
    /// Saves everything tracked once. When it is saved, the Estimate is read back, so the answer is what a later read returns;
    /// the read back is null when another device deleted the Estimate right after the save. Any other save result is
    /// returned as it is, with no read back.
    /// </summary>
    public static async Task<(EstimateSaveResult Save, EstimateDetails? Saved)> SaveAndReadBackAsync(
        IEstimateRepository repository,
        IEstimateReader reader,
        Guid estimateId,
        CancellationToken cancellationToken)
    {
        var save = await repository.SaveChangesAsync(cancellationToken);
        if (save != EstimateSaveResult.Saved)
        {
            return (save, null);
        }

        return (save, await reader.GetAsync(estimateId, cancellationToken));
    }
}