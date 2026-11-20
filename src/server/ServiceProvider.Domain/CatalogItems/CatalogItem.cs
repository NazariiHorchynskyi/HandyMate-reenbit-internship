using ServiceProvider.Domain.Providers;

namespace ServiceProvider.Domain.CatalogItems;

/// <summary>
/// One item of a Provider's catalog, My Items (Story 2.4, Design Note 2.4-T1a/T1b): a service or material with its unit
/// price and tax status. The Provider's items are the catalog; there is no Catalog entity. It belongs to exactly one
/// Provider: <see cref="ProviderId"/> is set once, by <see cref="Create"/>. Deleting removes the row; documents keep
/// their own copies of the line.
/// </summary>
public sealed class CatalogItem : IProviderOwned
{
    // Used by EF Core to materialize rows; application code uses Create.
    private CatalogItem()
    {
        Name = string.Empty;
    }

    public Guid Id { get; private set; }

    /// <summary>The Provider the item belongs to; never changes.</summary>
    public Guid ProviderId { get; private set; }

    /// <summary>The Item name, trimmed (<see cref="CatalogItemRules.CleanName"/>), one line, up to 100 characters.</summary>
    public string Name { get; private set; }

    /// <summary>The Unit price in USD, from 0 to 999,999.99 with up to 2 decimal places.</summary>
    public decimal UnitPrice { get; private set; }

    public CatalogItemType Type { get; private set; }

    public TaxStatus TaxStatus { get; private set; }

    /// <summary>The edit-conflict version: 0 for a new item, raised by 1 on every edit.</summary>
    public int Version { get; private set; }

    /// <summary>When the item was created (UTC).</summary>
    public DateTimeOffset CreatedAt { get; private set; }

    /// <summary>Creates an item of <paramref name="providerId"/> with <see cref="Version"/> 0.</summary>
    /// <param name="providerId">The signed-in Provider; required.</param>
    /// <param name="utcNow">The creation time, with a zero offset.</param>
    /// <param name="name">Required; trimmed, one line, up to 100 characters.</param>
    /// <param name="unitPrice">0 to 999,999.99, up to 2 decimal places.</param>
    /// <param name="type">Service or Material.</param>
    /// <param name="taxStatus">Taxable or Not taxable.</param>
    /// <exception cref="ArgumentException">The Provider id is empty, the time is not UTC, or a value breaks a rule.</exception>
    public static CatalogItem Create(
        Guid providerId,
        DateTimeOffset utcNow,
        string name,
        decimal unitPrice,
        CatalogItemType type,
        TaxStatus taxStatus)
    {
        if (providerId == Guid.Empty)
        {
            throw new ArgumentException("Provider id is required.", nameof(providerId));
        }

        // SQL Server datetimeoffset keeps any offset as given, so a local time would be stored silently.
        if (utcNow.Offset != TimeSpan.Zero)
        {
            throw new ArgumentException("Time must be in UTC.", nameof(utcNow));
        }

        var item = new CatalogItem
        {
            // Version 7 GUIDs are time-ordered, which keeps the primary key index compact.
            Id = Guid.CreateVersion7(utcNow),
            ProviderId = providerId,
            CreatedAt = utcNow,
        };
        item.Apply(name, unitPrice, type, taxStatus);
        return item;
    }

    /// <summary>Replaces every field and raises the version. Nothing changes when a value breaks a rule.</summary>
    /// <exception cref="ArgumentException">A value breaks a rule.</exception>
    public void Update(string name, decimal unitPrice, CatalogItemType type, TaxStatus taxStatus)
    {
        Apply(name, unitPrice, type, taxStatus);
        Version++;
    }

    // Checks every value first, then sets every field, so a broken rule changes nothing.
    private void Apply(string name, decimal unitPrice, CatalogItemType type, TaxStatus taxStatus)
    {
        var cleanName = CatalogItemRules.CleanName(name)
            ?? throw new ArgumentException("Name is required.", nameof(name));

        if (cleanName.Length > CatalogItemRules.NameMaxLength)
        {
            throw new ArgumentException($"A name must be at most {CatalogItemRules.NameMaxLength} characters.", nameof(name));
        }

        if (!CatalogItemRules.IsSingleLine(cleanName))
        {
            throw new ArgumentException("A name must be on one line.", nameof(name));
        }

        if (!CatalogItemRules.IsValidUnitPrice(unitPrice))
        {
            throw new ArgumentException(
                $"A Unit price must be from 0 to {CatalogItemRules.UnitPriceMax} with at most {CatalogItemRules.UnitPriceDecimals} decimal places.",
                nameof(unitPrice));
        }

        if (!Enum.IsDefined(type))
        {
            throw new ArgumentException("A type must be Service or Material.", nameof(type));
        }

        if (!Enum.IsDefined(taxStatus))
        {
            throw new ArgumentException("A tax status must be Taxable or NotTaxable.", nameof(taxStatus));
        }

        Name = cleanName;
        // Always 2 decimal places (150.5 becomes 150.50), as the decimal(9,2) column returns it, so a created or edited
        // item is shown exactly as the next read shows it. Adding 0.00 pads the scale; the value is already rounded.
        UnitPrice = decimal.Round(unitPrice, CatalogItemRules.UnitPriceDecimals) + 0.00m;
        Type = type;
        TaxStatus = taxStatus;
    }
}