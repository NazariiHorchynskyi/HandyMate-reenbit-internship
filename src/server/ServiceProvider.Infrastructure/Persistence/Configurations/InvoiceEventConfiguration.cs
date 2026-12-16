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
    // "InvoiceRejected" is the longest type today; room for longer ones later.
    private const int TypeMaxLength = 40;

    private const string TypeCheckName = "CK_InvoiceEvents_Type";

    // Named so the public repository can tell "the Invoice was deleted after the lookup" from any other database error.
    internal const string InvoiceForeignKeyName = "FK_InvoiceEvents_Invoices_InvoiceId";

    internal const string EmailAttemptsColumn = "EmailAttempts";

    internal const string EmailDueAtColumn = "EmailDueAt";

    internal const string EmailSentAtColumn = "EmailSentAt";

    internal const string EmailFailedAtColumn = "EmailFailedAt";

    private static readonly string TypeCheckSql =
        $"[Type] IN ({string.Join(", ", Enum.GetNames<InvoiceEventType>().Select(name => $"N'{name}'"))})";

    public void Configure(EntityTypeBuilder<InvoiceEvent> builder)
    {
        // Built from the enum, so a new type changes the model and needs a migration that changes the CHECK.
        builder.ToTable("InvoiceEvents", table => table.HasCheckConstraint(TypeCheckName, TypeCheckSql));

        builder.HasKey(invoiceEvent => invoiceEvent.Id);
        builder.Property(invoiceEvent => invoiceEvent.Id).ValueGeneratedNever();

        // Cascade, as on EstimateEvents: the events go with their Invoice. Only a Pending Invoice is ever deleted (by its own Delete or
        // with its Job), and one can have an InvoiceRejected event: after Revise, or after Cancel and Move to Active, a Rejected
        // Invoice is Pending again. A Paid Invoice has a Completed Job and is never deleted. The Provider's cascade stays off (below).
        builder.HasOne<Invoice>()
            .WithMany()
            .HasForeignKey(invoiceEvent => invoiceEvent.InvoiceId)
            .HasConstraintName(InvoiceForeignKeyName)
            .OnDelete(DeleteBehavior.Cascade);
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

        // The Customer's comment; null for a payment.
        builder.Property(invoiceEvent => invoiceEvent.Comment).HasMaxLength(DocumentRules.CommentMaxLength);

        ConfigureEmailState(builder);
    }

    // The delivery state of the email to the Provider (Story 5.10, Design Note 5.10/5.11-T1, decision 9): shadow columns, not Domain
    // state, as on the Estimate's events. Written only by InvoiceAnswerEmailOutbox, in its own SQL statements.
    private static void ConfigureEmailState(EntityTypeBuilder<InvoiceEvent> builder)
    {
        // Tries claimed so far; 0 for a new event.
        builder.Property<int>(EmailAttemptsColumn).HasDefaultValue(0).IsRequired();

        // The lease while a try runs, then the time of the next try; null means due now.
        builder.Property<DateTimeOffset?>(EmailDueAtColumn);

        // The provider accepted the email; never claimed again.
        builder.Property<DateTimeOffset?>(EmailSentAtColumn);

        // The last try failed; never claimed again.
        builder.Property<DateTimeOffset?>(EmailFailedAtColumn);

        // The poll reads only the few events still unsent.
        builder.HasIndex(EmailDueAtColumn, nameof(InvoiceEvent.OccurredAt))
            .HasDatabaseName("IX_InvoiceEvents_EmailDue")
            .HasFilter($"[{EmailSentAtColumn}] IS NULL AND [{EmailFailedAtColumn}] IS NULL");
    }
}