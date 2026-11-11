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

        // A complex property, not a table: five nullable columns on Providers. An all-null address is PostalAddress.Empty.
        // Every column fits the whole address, so no part has a limit of its own below it; only the total is limited
        // (by the Domain), and state and ZIP by their formats.
        builder.ComplexProperty(p => p.Address, address =>
        {
            address.Property(a => a.Street).HasColumnName("Address_Street").HasMaxLength(CompanyProfileRules.AddressMaxLength);
            address.Property(a => a.Apartment).HasColumnName("Address_Apartment").HasMaxLength(CompanyProfileRules.AddressMaxLength);
            address.Property(a => a.City).HasColumnName("Address_City").HasMaxLength(CompanyProfileRules.AddressMaxLength);
            address.Property(a => a.State).HasColumnName("Address_State").HasMaxLength(CompanyProfileRules.AddressMaxLength);
            address.Property(a => a.Zip).HasColumnName("Address_Zip").HasMaxLength(CompanyProfileRules.AddressMaxLength);
        });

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
}