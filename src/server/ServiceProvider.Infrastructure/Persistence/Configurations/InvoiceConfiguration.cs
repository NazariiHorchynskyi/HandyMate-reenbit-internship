using System.Globalization;

using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

using ServiceProvider.Domain.CatalogItems;
using ServiceProvider.Domain.Customers;
using ServiceProvider.Domain.Estimates;
using ServiceProvider.Domain.Invoices;
using ServiceProvider.Domain.Jobs;
using ServiceProvider.Domain.Providers;

namespace ServiceProvider.Infrastructure.Persistence.Configurations;

/// <summary>
/// An Invoice with its Line items (Story 5.1, Design Note 5.1-T1) and its link (Design Note 5.3-T1): the shape of
/// <see cref="EstimateConfiguration"/> without the answer, so the copied values keep the Estimate's column types. The
/// isolation filter and the <c>ProviderId</c> concurrency token are added for every <see cref="IProviderOwned"/> type by
/// <see cref="ProviderIsolation"/>, not here; the Line items are owned, so the Invoice's filter covers them.
/// </summary>
internal sealed class InvoiceConfiguration : IEntityTypeConfiguration<Invoice>
{
    // The same sizes as the Estimate's columns, so a copied value always fits.
    private const int EnumMaxLength = 20;
    private const int NumberMaxLength = 20;
    private const int UnitPricePrecision = 18;
    private const int TaxRatePrecision = 6;
    private const int MoneyPrecision = 13;

    private const string StatusCheckName = "CK_Invoices_Status";

    private const string PaymentMethodCheckName = "CK_Invoices_PaymentMethod";

    private const string RejectionCheckName = "CK_Invoices_Rejection";

    private const string QuantityCheckName = "CK_InvoiceLineItems_Quantity";

    // Base64Url is case-sensitive: a binary collation keeps "abc" and "ABC" two tokens, as the Estimate's.
    private const string LinkTokenCollation = "Latin1_General_BIN2";

    /// <summary>The unique index on the Job: a second Invoice for a Job (two approvals at once) breaks it.</summary>
    public const string JobIdIndexName = "IX_Invoices_JobId";

    /// <summary>The unique index on the Provider and the number.</summary>
    public const string NumberIndexName = "IX_Invoices_ProviderId_Number";

    /// <summary>The unique index on the link token, only for Invoices with a token: two Invoices never share a link.</summary>
    public const string LinkTokenIndexName = "IX_Invoices_LinkToken";

    /// <summary>The foreign key to the Job: the Job deleted after the approval's lookup breaks it.</summary>
    public const string JobForeignKeyName = "FK_Invoices_Jobs_JobId";

    private static readonly string StatusCheckSql =
        $"[Status] IN ({string.Join(", ", Enum.GetNames<InvoiceStatus>().Select(name => $"N'{name}'"))})";

    private static readonly string PaymentMethodCheckSql =
        $"[PaymentMethod] IN ({string.Join(", ", Enum.GetNames<PaymentMethod>().Select(name => $"N'{name}'"))})";

    // Story 5.10, Design Note 5.10/5.11-T1, decision 5: Rejected means a day and a comment; a day means a comment and Rejected or
    // Canceled (Cancel keeps the rejection). A comment alone is fine: Revise keeps it. The PaidOn guard stays deferred.
    private static readonly string RejectionCheckSql =
        $"([Status] <> N'{nameof(InvoiceStatus.Rejected)}' OR ([RejectedOn] IS NOT NULL AND [CustomerComment] IS NOT NULL)) "
        + $"AND ([RejectedOn] IS NULL OR ([CustomerComment] IS NOT NULL AND [Status] IN (N'{nameof(InvoiceStatus.Rejected)}', N'{nameof(InvoiceStatus.Canceled)}')))";

    private static readonly string QuantityCheckSql =
        string.Create(CultureInfo.InvariantCulture, $"[Quantity] BETWEEN 1 AND {EstimateRules.QuantityMax}");

    public void Configure(EntityTypeBuilder<Invoice> builder)
    {
        // The database refuses any status but the InvoiceStatus names; built from the enum, as for the Estimate.
        builder.ToTable("Invoices", table =>
        {
            table.HasCheckConstraint(StatusCheckName, StatusCheckSql);
            table.HasCheckConstraint(PaymentMethodCheckName, PaymentMethodCheckSql);
            table.HasCheckConstraint(RejectionCheckName, RejectionCheckSql);
        });

        builder.HasKey(invoice => invoice.Id);
        builder.Property(invoice => invoice.Id).ValueGeneratedNever();

        // Every Invoice belongs to one Provider, with no navigation, as the Estimate.
        builder.HasOne<Provider>()
            .WithMany()
            .HasForeignKey(invoice => invoice.ProviderId)
            .OnDelete(DeleteBehavior.Cascade);

        // One Invoice per Job: the unique index refuses a second (two approvals at once). Restrict: a document is never deleted
        // silently with its Job; JobRepository.Remove deletes a Pending one on purpose (Design Note 5.1-T1, decision 3). No link
        // to the Estimate (section 3): the Invoice belongs to the Job.
        builder.HasOne<Job>()
            .WithOne(job => job.Invoice)
            .HasForeignKey<Invoice>(invoice => invoice.JobId)
            .HasConstraintName(JobForeignKeyName)
            .OnDelete(DeleteBehavior.Restrict);
        builder.HasIndex(invoice => invoice.JobId).IsUnique().HasDatabaseName(JobIdIndexName);

        // A number is never repeated for a Provider; it also covers the Provider foreign key.
        builder.HasIndex(invoice => new { invoice.ProviderId, invoice.Number }).IsUnique().HasDatabaseName(NumberIndexName);

        builder.Property(invoice => invoice.Number).HasMaxLength(NumberMaxLength).IsUnicode(false).IsRequired();

        // Stored by name ("Pending", ...), so the rows read well and the enum order can change.
        builder.Property(invoice => invoice.Status).HasConversion<string>().HasMaxLength(EnumMaxLength).IsRequired();

        // The copy of the Estimate's tax and money, in the Estimate's column types.
        builder.Property(invoice => invoice.TaxName).HasMaxLength(TaxRules.NameMaxLength);
        builder.Property(invoice => invoice.TaxRate).HasPrecision(TaxRatePrecision, TaxRules.RateMaxDecimalPlaces);
        builder.Property(invoice => invoice.Subtotal).HasPrecision(MoneyPrecision, CatalogItemRules.UnitPriceDecimals).IsRequired();
        builder.Property(invoice => invoice.Tax).HasPrecision(MoneyPrecision, CatalogItemRules.UnitPriceDecimals);
        builder.Property(invoice => invoice.Total).HasPrecision(MoneyPrecision, CatalogItemRules.UnitPriceDecimals).IsRequired();

        // The details kept when the document closes (BUG-054); all four are null while it is open, so an old copy can't be read by mistake.
        builder.Property(invoice => invoice.JobTitle).HasMaxLength(JobRules.DescriptionMaxLength);
        builder.Property(invoice => invoice.CustomerName).HasMaxLength(CustomerRules.NameMaxLength);
        builder.Property(invoice => invoice.CustomerPhone).HasMaxLength(CompanyProfileRules.PhoneLength).IsUnicode(false);
        builder.Property(invoice => invoice.Address).HasMaxLength(JobRules.AddressMaxLength);

        // Checked by EF Core on every UPDATE (WHERE Version = @read); later stories raise it.
        builder.Property(invoice => invoice.Version).IsConcurrencyToken().HasDefaultValue(0).ValueGeneratedNever();

        // Owned rows in their own table, as the Estimate's Line items: they load and save with the Invoice and are covered by
        // its isolation filter.
        builder.OwnsMany(invoice => invoice.Items, items =>
        {
            items.ToTable("InvoiceLineItems", table => table.HasCheckConstraint(QuantityCheckName, QuantityCheckSql));
            items.WithOwner().HasForeignKey(item => item.InvoiceId);
            items.HasKey(item => item.Id);
            items.Property(item => item.Id).ValueGeneratedNever();
            items.Property(item => item.Position).IsRequired();
            items.Property(item => item.Name).HasMaxLength(CatalogItemRules.NameMaxLength).IsRequired();
            items.Property(item => item.UnitPrice).HasPrecision(UnitPricePrecision, CatalogItemRules.UnitPriceDecimals);
            items.Property(item => item.Type).HasConversion<string>().HasMaxLength(EnumMaxLength).IsRequired();
            items.Property(item => item.TaxStatus).HasConversion<string>().HasMaxLength(EnumMaxLength).IsRequired();
            items.Property(item => item.Quantity).IsRequired();
        });

        builder.Navigation(invoice => invoice.Items).HasField("_items").UsePropertyAccessMode(PropertyAccessMode.Field);

        // The link (Design Note 5.3-T1), as the Estimate's: the token as it is, because GET must show the full link again; unique
        // when set (EF Core filters the index on IS NOT NULL). A concurrency token, so the second of two first Generates
        // (WHERE LinkToken IS NULL) fails and one token is kept.
        builder.Property(invoice => invoice.LinkToken)
            .HasMaxLength(DocumentLinkToken.Length)
            .IsUnicode(false)
            .UseCollation(LinkTokenCollation)
            .IsConcurrencyToken();
        builder.HasIndex(invoice => invoice.LinkToken).IsUnique().HasDatabaseName(LinkTokenIndexName);
        builder.Property(invoice => invoice.LinkExpiresAt);

        // The Customer's answer (Design Note 5.9-T1, decision 2): days in the Provider's time zone, as the Estimate's answer days; the Paid step (Pay and Paid in cash) writes PaidOn, PaidAt and PaymentMethod, nothing writes the rest yet.
        builder.Property(invoice => invoice.PaidOn);
        builder.Property(invoice => invoice.PaidAt);

        // Stored by name ("Online", "Cash"), null until Paid; the CHECK is built from the enum.
        builder.Property(invoice => invoice.PaymentMethod).HasConversion<string>().HasMaxLength(EnumMaxLength);
        builder.Property(invoice => invoice.RejectedOn);
        builder.Property(invoice => invoice.CustomerComment).HasMaxLength(DocumentRules.CommentMaxLength);
    }
}