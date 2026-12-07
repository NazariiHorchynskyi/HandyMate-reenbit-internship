using System.Globalization;

using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

using ServiceProvider.Domain.CatalogItems;
using ServiceProvider.Domain.Customers;
using ServiceProvider.Domain.Estimates;
using ServiceProvider.Domain.Jobs;
using ServiceProvider.Domain.Providers;

namespace ServiceProvider.Infrastructure.Persistence.Configurations;

/// <summary>
/// An Estimate with its Line items (Story 4.1, Design Note 4.1-T1). The isolation filter and the <c>ProviderId</c>
/// concurrency token are added for every <see cref="IProviderOwned"/> type by <see cref="ProviderIsolation"/>, not here;
/// the Line items are owned, so the Estimate's filter covers them.
/// </summary>
internal sealed class EstimateConfiguration : IEntityTypeConfiguration<Estimate>
{
    // "NotApproved" is the longest status and "NotTaxable" the longest of the other enums; room for a longer one later.
    private const int EnumMaxLength = 20;

    // "E-" and up to 18 digits; the Domain has no upper limit on the sequence.
    private const int NumberMaxLength = 20;

    // The column holds more than the Domain's limit (999,999.99); the limit is kept by the Domain and the validator.
    private const int UnitPricePrecision = 18;

    private const string StatusCheckName = "CK_Estimates_Status";

    private const string QuantityCheckName = "CK_EstimateLineItems_Quantity";

    /// <summary>The unique index on the Job: a second Estimate for a Job (a double tap) breaks it.</summary>
    public const string JobIdIndexName = "IX_Estimates_JobId";

    /// <summary>The unique index on the Provider and the number.</summary>
    public const string NumberIndexName = "IX_Estimates_ProviderId_Number";

    private static readonly string StatusCheckSql =
        $"[Status] IN ({string.Join(", ", Enum.GetNames<EstimateStatus>().Select(name => $"N'{name}'"))})";

    private static readonly string QuantityCheckSql =
        string.Create(CultureInfo.InvariantCulture, $"[Quantity] BETWEEN 1 AND {EstimateRules.QuantityMax}");

    public void Configure(EntityTypeBuilder<Estimate> builder)
    {
        // The database refuses any status but the EstimateStatus names, as for a Job. Built from the enum, so a new or
        // renamed status changes the model and needs a migration that changes the CHECK.
        builder.ToTable("Estimates", table => table.HasCheckConstraint(StatusCheckName, StatusCheckSql));

        builder.HasKey(estimate => estimate.Id);
        builder.Property(estimate => estimate.Id).ValueGeneratedNever();

        // Every Estimate belongs to one Provider. No navigation, so the Domain entities stay independent. Cascade only
        // matters if a Provider is ever removed (no such feature).
        builder.HasOne<Provider>()
            .WithMany()
            .HasForeignKey(estimate => estimate.ProviderId)
            .OnDelete(DeleteBehavior.Cascade);

        // One Estimate per Job: the unique index on JobId is also what makes a double tap a refused duplicate, never a
        // second row. Restrict: a document is never deleted silently with its Job (Story 3.6 deletes a Draft on purpose).
        builder.HasOne<Job>()
            .WithOne(job => job.Estimate)
            .HasForeignKey<Estimate>(estimate => estimate.JobId)
            .OnDelete(DeleteBehavior.Restrict);
        builder.HasIndex(estimate => estimate.JobId).IsUnique().HasDatabaseName(JobIdIndexName);

        // A number is never repeated for a Provider. It also covers the Provider foreign key, so EF Core drops the
        // separate ProviderId index.
        builder.HasIndex(estimate => new { estimate.ProviderId, estimate.Number }).IsUnique().HasDatabaseName(NumberIndexName);

        builder.Property(estimate => estimate.Number).HasMaxLength(NumberMaxLength).IsUnicode(false).IsRequired();

        // Stored by name ("Draft", ...), so the rows read well and the enum order can change.
        builder.Property(estimate => estimate.Status).HasConversion<string>().HasMaxLength(EnumMaxLength).IsRequired();

        builder.Property(estimate => estimate.CustomerName).HasMaxLength(CustomerRules.NameMaxLength).IsRequired();
        builder.Property(estimate => estimate.CustomerPhone).HasMaxLength(CompanyProfileRules.PhoneLength).IsUnicode(false);
        builder.Property(estimate => estimate.Address).HasMaxLength(JobRules.AddressMaxLength);

        // Raised by the Domain on every status change and checked by EF Core on every UPDATE (WHERE Version = @read).
        builder.Property(estimate => estimate.Version).IsConcurrencyToken().HasDefaultValue(0).ValueGeneratedNever();

        // Owned rows in their own table: they load and save with the Estimate and are covered by its isolation filter,
        // because an owned type cannot be queried on its own. No Provider of their own, like the Visits of a Job.
        builder.OwnsMany(estimate => estimate.Items, items =>
        {
            // The database refuses a quantity outside the Domain's range (Design Note 4.2-T1), as a last guard behind the
            // Domain. Built from EstimateRules, so a new limit changes the model and needs a migration that changes the CHECK.
            items.ToTable("EstimateLineItems", table => table.HasCheckConstraint(QuantityCheckName, QuantityCheckSql));
            items.WithOwner().HasForeignKey(item => item.EstimateId);
            items.HasKey(item => item.Id);
            items.Property(item => item.Id).ValueGeneratedNever();
            items.Property(item => item.Position).IsRequired();
            items.Property(item => item.Name).HasMaxLength(CatalogItemRules.NameMaxLength).IsRequired();
            items.Property(item => item.UnitPrice).HasPrecision(UnitPricePrecision, CatalogItemRules.UnitPriceDecimals);

            // Stored by name ("Service", "NotTaxable", ...), as on My Items.
            items.Property(item => item.Type).HasConversion<string>().HasMaxLength(EnumMaxLength).IsRequired();
            items.Property(item => item.TaxStatus).HasConversion<string>().HasMaxLength(EnumMaxLength).IsRequired();
            items.Property(item => item.Quantity).IsRequired();
        });
        builder.Navigation(estimate => estimate.Items).HasField("_items").UsePropertyAccessMode(PropertyAccessMode.Field);
    }
}