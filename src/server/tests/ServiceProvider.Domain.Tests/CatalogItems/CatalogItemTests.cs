using System.Globalization;

using ServiceProvider.Domain.CatalogItems;
using ServiceProvider.Domain.Providers;

namespace ServiceProvider.Domain.Tests.CatalogItems;

/// <summary>The catalog item entity (Story 2.4, Design Note 2.4-T1a/T1b).</summary>
public sealed class CatalogItemTests
{
    private static readonly Guid ProviderId = Guid.NewGuid();
    private static readonly DateTimeOffset UtcNow = new(2026, 11, 19, 12, 0, 0, TimeSpan.Zero);

    [Fact]
    public void Create_sets_the_trimmed_name_the_price_the_type_the_tax_status_the_Provider_and_version_0()
    {
        var item = CatalogItem.Create(ProviderId, UtcNow, "  AC repair ", 150.5m, CatalogItemType.Service, TaxStatus.Taxable);

        Assert.NotEqual(Guid.Empty, item.Id);
        Assert.Equal(ProviderId, item.ProviderId);
        Assert.Equal(UtcNow, item.CreatedAt);
        Assert.Equal("AC repair", item.Name);
        Assert.Equal(150.5m, item.UnitPrice);
        Assert.Equal(CatalogItemType.Service, item.Type);
        Assert.Equal(TaxStatus.Taxable, item.TaxStatus);
        Assert.Equal(0, item.Version);
    }

    [Fact]
    public void Create_requires_a_Provider_and_a_UTC_time()
    {
        Assert.Throws<ArgumentException>(() =>
            CatalogItem.Create(Guid.Empty, UtcNow, "AC repair", 150m, CatalogItemType.Service, TaxStatus.Taxable));
        Assert.Throws<ArgumentException>(() => CatalogItem.Create(
            ProviderId, new DateTimeOffset(2026, 11, 19, 12, 0, 0, TimeSpan.FromHours(-6)), "AC repair", 150m, CatalogItemType.Service, TaxStatus.Taxable));
    }

    [Fact]
    public void Update_changes_every_field_and_raises_the_version()
    {
        var item = Saved();

        item.Update(" #2 filter  ", 0m, CatalogItemType.Material, TaxStatus.NotTaxable);

        Assert.Equal("#2 filter", item.Name);
        Assert.Equal(0m, item.UnitPrice);
        Assert.Equal(CatalogItemType.Material, item.Type);
        Assert.Equal(TaxStatus.NotTaxable, item.TaxStatus);
        Assert.Equal(1, item.Version);

        item.Update("#2 filter", 999_999.99m, CatalogItemType.Material, TaxStatus.NotTaxable);

        Assert.Equal(999_999.99m, item.UnitPrice);
        Assert.Equal(2, item.Version);
    }

    [Theory]
    [InlineData("", "150")]
    [InlineData("   ", "150")]
    [InlineData("AC\nrepair", "150")]
    [InlineData(null, "150")] // a 101-character name
    [InlineData("AC repair", "-0.01")]
    [InlineData("AC repair", "1000000.00")]
    [InlineData("AC repair", "80.255")]
    public void A_broken_rule_throws_on_create_and_leaves_the_item_unchanged_on_update(string? name, string price)
    {
        name ??= new string('a', CatalogItemRules.NameMaxLength + 1);
        var unitPrice = decimal.Parse(price, CultureInfo.InvariantCulture);
        var item = Saved();

        Assert.Throws<ArgumentException>(() =>
            CatalogItem.Create(ProviderId, UtcNow, name, unitPrice, CatalogItemType.Material, TaxStatus.NotTaxable));
        Assert.Throws<ArgumentException>(() => item.Update(name, unitPrice, CatalogItemType.Material, TaxStatus.NotTaxable));

        Assert.Equal("AC repair", item.Name);
        Assert.Equal(150m, item.UnitPrice);
        Assert.Equal(CatalogItemType.Service, item.Type);
        Assert.Equal(TaxStatus.Taxable, item.TaxStatus);
        Assert.Equal(0, item.Version);
    }

    // Passes with the stub already: the isolation filter and the save guard apply to every IProviderOwned type.
    [Fact]
    public void A_catalog_item_belongs_to_one_Provider()
    {
        Assert.True(typeof(IProviderOwned).IsAssignableFrom(typeof(CatalogItem)));
    }

    private static CatalogItem Saved() =>
        CatalogItem.Create(ProviderId, UtcNow, "AC repair", 150m, CatalogItemType.Service, TaxStatus.Taxable);
}