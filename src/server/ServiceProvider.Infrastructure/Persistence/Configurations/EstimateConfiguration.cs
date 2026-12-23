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

    // Same as the Providers.TaxRate column.
    private const int TaxRatePrecision = 6;

    // 13 digits and 2 decimals: the same 9 bytes in SQL Server as 11, and room for 20 items of 999 x 999,999.99 plus 100% tax.
    private const int MoneyPrecision = 13;

    private const string StatusCheckName = "CK_Estimates_Status";

    private const string QuantityCheckName = "CK_EstimateLineItems_Quantity";

    /// <summary>The unique index on the Job: a second Estimate for a Job (a double tap) breaks it.</summary>
    public const string JobIdIndexName = "IX_Estimates_JobId";

    /// <summary>The unique index on the link token, only for Estimates with a token: two Estimates never share a link.</summary>
    public const string LinkTokenIndexName = "IX_Estimates_LinkToken";

    // Base64Url is case-sensitive: a binary collation keeps "abc" and "ABC" two tokens (Design Note 4.6-T1, decision 1).
    private const string LinkTokenCollation = "Latin1_General_BIN2";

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

        // The Provider's tax as copied when the Estimate was made (the same sizes as the Providers columns) and the worked-out
        // money (Design Note 4.3-T1): decimal(13,2) holds the largest Total the limits allow, about 40 billion.
        builder.Property(estimate => estimate.TaxName).HasMaxLength(TaxRules.NameMaxLength);
        builder.Property(estimate => estimate.TaxRate).HasPrecision(TaxRatePrecision, TaxRules.RateMaxDecimalPlaces);
        builder.Property(estimate => estimate.Subtotal).HasPrecision(MoneyPrecision, CatalogItemRules.UnitPriceDecimals).IsRequired();
        builder.Property(estimate => estimate.Tax).HasPrecision(MoneyPrecision, CatalogItemRules.UnitPriceDecimals);
        builder.Property(estimate => estimate.Total).HasPrecision(MoneyPrecision, CatalogItemRules.UnitPriceDecimals).IsRequired();

        // The details kept when the document closes (BUG-054); all four are null while it is open, so an old copy can't be read by mistake.
        builder.Property(estimate => estimate.JobTitle).HasMaxLength(JobRules.DescriptionMaxLength);
        builder.Property(estimate => estimate.CustomerName).HasMaxLength(CustomerRules.NameMaxLength);
        builder.Property(estimate => estimate.CustomerPhone).HasMaxLength(CompanyProfileRules.PhoneLength).IsUnicode(false);
        builder.Property(estimate => estimate.Address).HasMaxLength(JobRules.AddressMaxLength);

        // Raised by the Domain on every status change and every edit, and checked by EF Core on every UPDATE (WHERE Version = @read).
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

        // The link (Design Note 4.6-T1): the token as it is, not hashed like a refresh token, because GET must show the full
        // link again (decision 1); unique when set (EF Core filters the index on IS NOT NULL). A
        // concurrency token, so the second of two first Generates (WHERE LinkToken IS NULL) fails and one token is kept.
        builder.Property(estimate => estimate.LinkToken)
            .HasMaxLength(DocumentLinkToken.Length)
            .IsUnicode(false)
            .UseCollation(LinkTokenCollation)
            .IsConcurrencyToken();
        builder.HasIndex(estimate => estimate.LinkToken).IsUnique().HasDatabaseName(LinkTokenIndexName);
        builder.Property(estimate => estimate.LinkExpiresAt);

        // The Customer's answer (Design Note 4.8-T1): the day in the Provider's time zone and the comment of a rejection, as plain text.
        builder.Property(estimate => estimate.ApprovedOn);
        builder.Property(estimate => estimate.NotApprovedOn);
        builder.Property(estimate => estimate.CustomerComment).HasMaxLength(DocumentRules.CommentMaxLength);

        builder.Navigation(estimate => estimate.Items).HasField("_items").UsePropertyAccessMode(PropertyAccessMode.Field);
    }
}