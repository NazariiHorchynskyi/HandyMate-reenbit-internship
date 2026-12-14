using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

using ServiceProvider.Domain.Estimates;
using ServiceProvider.Domain.Invoices;
using ServiceProvider.Domain.Providers;

namespace ServiceProvider.Infrastructure.Persistence.Configurations;

/// <summary>
/// The append-only record of the Customer's answers to an Invoice (Story 5.9, Design Note 5.9-T1, decision 13). The isolation
/// filter and the <c>ProviderId</c> concurrency token are added for every <see cref="IProviderOwned"/> type by <see cref="ProviderIsolation"/>, not here.
/// </summary>
internal sealed class InvoiceEventConfiguration : IEntityTypeConfiguration<InvoiceEvent>
{
    // "InvoicePaid" is the longest type today; room for longer ones later (Reject, Story 5.10).
    private const int TypeMaxLength = 40;

    private const string TypeCheckName = "CK_InvoiceEvents_Type";

    // Named so the public repository can tell "the Invoice was deleted after the lookup" from any other database error.
    internal const string InvoiceForeignKeyName = "FK_InvoiceEvents_Invoices_InvoiceId";

    // Until the migration AddInvoiceRejection (Design Note 5.10/5.11-T1, decision 10) exists, InvoiceRejected is left out, so the model
    // still equals the last migration; that migration removes this filter.
    private static readonly string TypeCheckSql =
        $"[Type] IN ({string.Join(", ", Enum.GetNames<InvoiceEventType>().Where(name => name != nameof(InvoiceEventType.InvoiceRejected)).Select(name => $"N'{name}'"))})";

    public void Configure(EntityTypeBuilder<InvoiceEvent> builder)
    {
        // Built from the enum, so a new type changes the model and needs a migration that changes the CHECK.
        builder.ToTable("InvoiceEvents", table => table.HasCheckConstraint(TypeCheckName, TypeCheckSql));

        builder.HasKey(invoiceEvent => invoiceEvent.Id);
        builder.Property(invoiceEvent => invoiceEvent.Id).ValueGeneratedNever();

        // Restrict: an Invoice with events is never deleted silently (a Paid one has a Completed Job, which cannot be deleted).
        builder.HasOne<Invoice>()
            .WithMany()
            .HasForeignKey(invoiceEvent => invoiceEvent.InvoiceId)
            .HasConstraintName(InvoiceForeignKeyName)
            .OnDelete(DeleteBehavior.Restrict);
        builder.HasIndex(invoiceEvent => invoiceEvent.InvoiceId);

        // No cascade from the Provider: SQL Server refuses a second cascade path (Providers to Invoices to InvoiceEvents).
        builder.HasOne<Provider>()
            .WithMany()
            .HasForeignKey(invoiceEvent => invoiceEvent.ProviderId)
            .OnDelete(DeleteBehavior.Restrict);

        // Stored by name, so the rows read well and the enum order can change.
        builder.Property(invoiceEvent => invoiceEvent.Type).HasConversion<string>().HasMaxLength(TypeMaxLength).IsRequired();
        builder.Property(invoiceEvent => invoiceEvent.OccurredAt).IsRequired();
        builder.Property(invoiceEvent => invoiceEvent.On).IsRequired();

        // The Customer's comment; null for a payment (Story 5.10 writes the rejection's).
        builder.Property(invoiceEvent => invoiceEvent.Comment).HasMaxLength(DocumentRules.CommentMaxLength);
    }
}