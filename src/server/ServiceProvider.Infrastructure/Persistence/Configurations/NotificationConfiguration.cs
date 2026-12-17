using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

using ServiceProvider.Domain.CatalogItems;
using ServiceProvider.Domain.Customers;
using ServiceProvider.Domain.Estimates;
using ServiceProvider.Domain.Jobs;
using ServiceProvider.Domain.Notifications;
using ServiceProvider.Domain.Providers;

namespace ServiceProvider.Infrastructure.Persistence.Configurations;

/// <summary>
/// The Provider's notifications (Story 6.7, Design Note 6.7-T1, decision A1), one row per Customer answer with every value
/// copied. The isolation filter and the <c>ProviderId</c> concurrency token are added for every <see cref="IProviderOwned"/>
/// type by <see cref="ProviderIsolation"/>, not here. No foreign key to the document or the Job (decision 8): deleting either
/// never takes the card with it.
/// </summary>
internal sealed class NotificationConfiguration : IEntityTypeConfiguration<Notification>
{
    // "EstimateApproved" is the longest type today; room for longer ones later, as on the event tables.
    private const int TypeMaxLength = 40;

    // "E-" or "I-" and up to 18 digits, as on the Estimates and Invoices columns.
    private const int NumberMaxLength = 20;

    // The same decimal(13,2) as the documents' stored money.
    private const int MoneyPrecision = 13;

    private const string TypeCheckName = "CK_Notifications_Type";

    /// <summary>The bell and the list: the few unread rows of one Provider, already in the list's order.</summary>
    public const string UnreadIndexName = "IX_Notifications_Unread";

    /// <summary>The tab dots: the newest answer of one Provider and one type.</summary>
    public const string TabIndexName = "IX_Notifications_ProviderId_Type_OccurredAt";

    private static readonly string TypeCheckSql =
        $"[Type] IN ({string.Join(", ", Enum.GetNames<NotificationType>().Select(name => $"N'{name}'"))})";

    public void Configure(EntityTypeBuilder<Notification> builder)
    {
        // Built from the enum, so a new type changes the model and needs a migration that changes the CHECK.
        builder.ToTable("Notifications", table => table.HasCheckConstraint(TypeCheckName, TypeCheckSql));

        builder.HasKey(notification => notification.Id);
        builder.Property(notification => notification.Id).ValueGeneratedNever();

        // The only foreign key: the rows go with the account. No key to the document or the Job (decision 8).
        builder.HasOne<Provider>()
            .WithMany()
            .HasForeignKey(notification => notification.ProviderId)
            .OnDelete(DeleteBehavior.Cascade);

        // Stored by name, so the rows read well and the enum order can change.
        builder.Property(notification => notification.Type).HasConversion<string>().HasMaxLength(TypeMaxLength).IsRequired();

        builder.Property(notification => notification.DocumentId).IsRequired();
        builder.Property(notification => notification.DocumentNumber).HasMaxLength(NumberMaxLength).IsUnicode(false).IsRequired();
        builder.Property(notification => notification.CustomerName).HasMaxLength(CustomerRules.NameMaxLength).IsRequired();
        builder.Property(notification => notification.JobTitle).HasMaxLength(JobRules.DescriptionMaxLength).IsRequired();
        builder.Property(notification => notification.Total).HasPrecision(MoneyPrecision, CatalogItemRules.UnitPriceDecimals).IsRequired();

        // The Customer's comment, stored whole and cut by the client; null for an approval or a payment.
        builder.Property(notification => notification.Comment).HasMaxLength(DocumentRules.CommentMaxLength);

        builder.Property(notification => notification.OccurredAt).IsRequired();
        builder.Property(notification => notification.ReadAt);

        // The list reads only the unread rows of one Provider, newest first: a filtered index in exactly that order.
        builder.HasIndex(
                nameof(Notification.ProviderId),
                nameof(Notification.OccurredAt),
                nameof(Notification.Id))
            .HasDatabaseName(UnreadIndexName)
            .HasFilter($"[{nameof(Notification.ReadAt)}] IS NULL");

        // The dots ask "is there one of these types later than the tab's time" per Provider.
        builder.HasIndex(
                nameof(Notification.ProviderId),
                nameof(Notification.Type),
                nameof(Notification.OccurredAt))
            .HasDatabaseName(TabIndexName);
    }
}