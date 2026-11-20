using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

using ServiceProvider.Domain.CatalogItems;
using ServiceProvider.Domain.Providers;

namespace ServiceProvider.Infrastructure.Persistence.Configurations;

/// <summary>
/// A catalog item of My Items (Story 2.4, Design Note 2.4-T1a/T1b). The isolation filter and the <c>ProviderId</c>
/// concurrency token are added for every <see cref="IProviderOwned"/> type by <see cref="ProviderIsolation"/>, not here.
/// </summary>
internal sealed class CatalogItemConfiguration : IEntityTypeConfiguration<CatalogItem>
{
    // "NotTaxable" is the longest value of the two enums; room for a longer one later.
    private const int EnumMaxLength = 20;

    // decimal(9,2) is 9 digits, 2 of them after the point, so the column itself holds up to 9,999,999.99: ten times
    // CatalogItemRules.UnitPriceMax (999,999.99). The limit is kept by the Domain and the validator, not by the column.
    private const int UnitPricePrecision = 9;

    public void Configure(EntityTypeBuilder<CatalogItem> builder)
    {
        builder.ToTable("CatalogItems");

        builder.HasKey(item => item.Id);
        builder.Property(item => item.Id).ValueGeneratedNever();

        // Every item belongs to one Provider. No navigation, so the Domain entities stay independent. Cascade only
        // matters if a Provider is ever removed (no such feature).
        builder.HasOne<Provider>()
            .WithMany()
            .HasForeignKey(item => item.ProviderId)
            .OnDelete(DeleteBehavior.Cascade);

        // Serves the list: a seek on the Provider's rows, already in name order. Not unique: names may repeat. It also
        // covers the foreign key, so EF Core drops the separate ProviderId index.
        builder.HasIndex(item => new { item.ProviderId, item.Name });

        builder.Property(item => item.Name).HasMaxLength(CatalogItemRules.NameMaxLength).IsRequired();
        builder.Property(item => item.UnitPrice).HasPrecision(UnitPricePrecision, CatalogItemRules.UnitPriceDecimals);

        // Stored by name ("Service", "NotTaxable", ...), so the rows read well and the enum order can change.
        builder.Property(item => item.Type).HasConversion<string>().HasMaxLength(EnumMaxLength).IsRequired();
        builder.Property(item => item.TaxStatus).HasConversion<string>().HasMaxLength(EnumMaxLength).IsRequired();

        // Raised by the Domain on every edit and checked by EF Core on every UPDATE (WHERE Version = @read), as on
        // Customers.
        builder.Property(item => item.Version).IsConcurrencyToken().HasDefaultValue(0).ValueGeneratedNever();
    }
}