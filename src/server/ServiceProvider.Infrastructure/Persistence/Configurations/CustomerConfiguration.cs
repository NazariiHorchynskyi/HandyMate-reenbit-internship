using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

using ServiceProvider.Domain.Customers;
using ServiceProvider.Domain.Providers;

namespace ServiceProvider.Infrastructure.Persistence.Configurations;

/// <summary>
/// The Customer card (Story 2.1, Design Note 2.1-T2). The isolation filter and the <c>ProviderId</c> concurrency token
/// are added for every <see cref="IProviderOwned"/> type by <see cref="ProviderIsolation"/>, not here.
/// </summary>
internal sealed class CustomerConfiguration : IEntityTypeConfiguration<Customer>
{
    // "Rental" is the longest label name today; room for a longer one later.
    private const int LabelMaxLength = 10;

    public void Configure(EntityTypeBuilder<Customer> builder)
    {
        builder.ToTable("Customers");

        builder.HasKey(c => c.Id);
        builder.Property(c => c.Id).ValueGeneratedNever();

        // Every Customer belongs to one Provider. No navigation, so the Domain entities stay independent. Cascade only
        // matters if a Provider is ever removed (no such feature); Customers themselves are never deleted, only archived.
        builder.HasOne<Provider>()
            .WithMany()
            .HasForeignKey(c => c.ProviderId)
            .OnDelete(DeleteBehavior.Cascade);

        // Serves the Customer list (Design Note 2.2-T2): a seek on the Provider's rows, already in name order (the phones
        // join may still add a sort step). It also covers the foreign key, so EF Core drops the separate ProviderId index.
        builder.HasIndex(c => new { c.ProviderId, c.Name });

        builder.Property(c => c.Name).HasMaxLength(CustomerRules.NameMaxLength).IsRequired();
        builder.Property(c => c.Email).HasMaxLength(CustomerRules.EmailMaxLength).IsRequired();
        builder.Property(c => c.OnSiteContactName).HasMaxLength(CustomerRules.NameMaxLength);
        builder.Property(c => c.OnSiteContactPhone).HasMaxLength(CompanyProfileRules.PhoneLength).IsUnicode(false);

        // Null while the Customer is active; no default, so a row that exists before the column stays active. No index
        // yet: it depends on the list query, so it goes with the list task (Design Note 2.3-T2).
        builder.Property(c => c.ArchivedAt);

        // Private: only the full Customer card reads this column (CustomerDetails).
        builder.Property(c => c.PrivateNotes).HasMaxLength(CustomerRules.NotesMaxLength);

        // Raised by the Domain on every edit and checked by EF Core on every UPDATE (WHERE Version = @read), as on
        // Providers (Design Note 1.5-T1, decision B).
        builder.Property(c => c.Version).IsConcurrencyToken().HasDefaultValue(0).ValueGeneratedNever();

        // Owned rows in their own tables: they load and save with the Customer and are covered by its isolation filter,
        // because an owned type cannot be queried on its own. Position keeps the order the Provider chose.
        builder.OwnsMany(c => c.Phones, phones =>
        {
            phones.ToTable("CustomerPhones");
            phones.WithOwner().HasForeignKey("CustomerId");
            phones.HasKey("CustomerId", nameof(CustomerPhone.Position));
            phones.Property(phone => phone.Position).ValueGeneratedNever();
            phones.Property(phone => phone.Number)
                .HasMaxLength(CompanyProfileRules.PhoneLength)
                .IsUnicode(false)
                .IsRequired();

            // The duplicate phone check looks a number up among the Provider's Customers (Design Note 2.1-T3).
            phones.HasIndex(phone => phone.Number);
        });
        builder.Navigation(c => c.Phones).HasField("_phones").UsePropertyAccessMode(PropertyAccessMode.Field);

        builder.OwnsMany(c => c.Addresses, addresses =>
        {
            addresses.ToTable("CustomerAddresses");
            addresses.WithOwner().HasForeignKey("CustomerId");
            addresses.HasKey("CustomerId", nameof(CustomerAddress.Position));
            addresses.Property(address => address.Position).ValueGeneratedNever();
            addresses.Property(address => address.Text).HasMaxLength(CustomerRules.AddressMaxLength).IsRequired();

            // Stored by name ("Home", "Rental", ...), so the rows read well and the enum order can change.
            addresses.Property(address => address.Label).HasConversion<string>().HasMaxLength(LabelMaxLength);
            addresses.Property(address => address.OtherLabel).HasMaxLength(CustomerRules.OtherLabelMaxLength);
        });
        builder.Navigation(c => c.Addresses).HasField("_addresses").UsePropertyAccessMode(PropertyAccessMode.Field);
    }
}