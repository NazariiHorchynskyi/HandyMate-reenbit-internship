using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

using ServiceProvider.Domain.Providers;
using ServiceProvider.Infrastructure.Identity;

namespace ServiceProvider.Infrastructure.Persistence.Configurations;

internal sealed class ProviderConfiguration : IEntityTypeConfiguration<Provider>
{
    // The longest IANA ids are about 30 characters (e.g. America/Argentina/ComodRivadavia).
    private const int TimeZoneIdMaxLength = 64;

    public void Configure(EntityTypeBuilder<Provider> builder)
    {
        builder.ToTable("Providers");

        builder.HasKey(p => p.Id);
        builder.Property(p => p.Id).ValueGeneratedNever();

        builder.Property(p => p.TimeZoneId).HasMaxLength(TimeZoneIdMaxLength).IsRequired();

        ConfigureCompanyProfile(builder);

        // The number of the last Estimate made (Story 4.1): 0 for every existing Provider. Raised only together with the
        // Version, in the same save as the Estimate that uses the number.
        builder.Property(p => p.LastEstimateNumber).HasDefaultValue(0).ValueGeneratedNever();
        // The number of the last Invoice made (Story 5.1), as the Estimate's: 0 for every existing Provider, raised only together
        // with the Version, in the same save as the Invoice that uses the number.
        builder.Property(p => p.LastInvoiceNumber).HasDefaultValue(0).ValueGeneratedNever();
        ConfigureTaxSettings(builder);

        // One user has exactly one Provider: FK to AspNetUsers plus a unique index on UserId.
        // No navigation properties, so the Domain entity does not know about Identity.
        builder.HasOne<ApplicationUser>()
            .WithOne()
            .HasForeignKey<Provider>(p => p.UserId)
            .OnDelete(DeleteBehavior.Cascade);
        builder.HasIndex(p => p.UserId).IsUnique();
    }

    /// <summary>The Company profile (Story 1.5, Design Note 1.5-T1). Every new column is nullable or has a default, so
    /// existing Providers become an empty profile.</summary>
    private static void ConfigureCompanyProfile(EntityTypeBuilder<Provider> builder)
    {
        builder.Property(p => p.BusinessName).HasMaxLength(CompanyProfileRules.BusinessNameMaxLength);

        // Raised by the Domain on every profile change and checked by EF Core on every UPDATE (WHERE Version = @read),
        // so a save that another save got in front of changes no row. Not rowversion: that would also change on writes
        // that are not profile edits (Design Note 1.5-T1, decision B).
        builder.Property(p => p.Version).IsConcurrencyToken().HasDefaultValue(0).ValueGeneratedNever();

        // One line of text in its cleaned-up form (the Domain cleans it and checks the length and the characters).
        builder.Property(p => p.Address).HasMaxLength(CompanyProfileRules.AddressMaxLength);
        builder.Property(p => p.ProfileEmail).HasMaxLength(CompanyProfileRules.EmailMaxLength);

        // The logo blob in the private "logos" container (Story 1.7), e.g. "{providerId}/{guid}.png"; null: no logo.
        // The client never sees the name: the profile carries a short-lived read link.
        builder.Property(p => p.LogoBlobName).HasMaxLength(CompanyProfileRules.LogoBlobNameMaxLength);

        // Owned rows in their own table: they load and save with the Provider and are covered by its isolation filter,
        // because an owned type cannot be queried on its own. Position keeps the order the Provider chose.
        builder.OwnsMany(p => p.Phones, phones =>
        {
            phones.ToTable("ProviderPhones");
            phones.WithOwner().HasForeignKey("ProviderId");
            phones.HasKey("ProviderId", nameof(ProviderPhone.Position));
            phones.Property(phone => phone.Position).ValueGeneratedNever();
            phones.Property(phone => phone.Number)
                .HasMaxLength(CompanyProfileRules.PhoneLength)
                .IsUnicode(false)
                .IsRequired();
        });
        builder.Navigation(p => p.Phones).HasField("_phones").UsePropertyAccessMode(PropertyAccessMode.Field);
    }

    /// <summary>
    /// The Tax settings (Story 1.8, Design Note 1.8-T1, decision B): a complex type in two <c>Providers</c> columns, so the
    /// name and the rate load and save with the Provider and its isolation filter. Existing Providers get rate 0 and no
    /// name, which means no tax.
    /// </summary>
    private static void ConfigureTaxSettings(EntityTypeBuilder<Provider> builder) =>
        builder.ComplexProperty(p => p.TaxSettings, tax =>
        {
            tax.Property(t => t.Name).HasColumnName("TaxName").HasMaxLength(TaxRules.NameMaxLength);

            // Percent with up to 3 decimal places, 0 to 100.000; stored exactly (8.875 stays 8.875).
            tax.Property(t => t.Rate)
                .HasColumnName("TaxRate")
                .HasPrecision(6, TaxRules.RateMaxDecimalPlaces)
                .HasDefaultValue(0m)
                .ValueGeneratedNever();
        });
}