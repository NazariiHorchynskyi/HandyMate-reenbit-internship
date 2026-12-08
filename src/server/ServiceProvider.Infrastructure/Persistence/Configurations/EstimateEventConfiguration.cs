using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

using ServiceProvider.Domain.Estimates;
using ServiceProvider.Domain.Providers;

namespace ServiceProvider.Infrastructure.Persistence.Configurations;

/// <summary>
/// The append-only record of the Customer's answers (Story 4.8, Design Note 4.8-T1, decision 2). The isolation filter and the
/// <c>ProviderId</c> concurrency token are added for every <see cref="IProviderOwned"/> type by <see cref="ProviderIsolation"/>, not here.
/// </summary>
internal sealed class EstimateEventConfiguration : IEntityTypeConfiguration<EstimateEvent>
{
    // "EstimateNotApproved" is the longest type; room for longer ones later.
    private const int TypeMaxLength = 40;

    private const string TypeCheckName = "CK_EstimateEvents_Type";

    // Named so the public repository can tell "the Estimate was deleted after the lookup" from any other database error.
    internal const string EstimateForeignKeyName = "FK_EstimateEvents_Estimates_EstimateId";

    private static readonly string TypeCheckSql =
        $"[Type] IN ({string.Join(", ", Enum.GetNames<EstimateEventType>().Select(name => $"N'{name}'"))})";

    public void Configure(EntityTypeBuilder<EstimateEvent> builder)
    {
        // Built from the enum, so a new type changes the model and needs a migration that changes the CHECK.
        builder.ToTable("EstimateEvents", table => table.HasCheckConstraint(TypeCheckName, TypeCheckSql));

        builder.HasKey(estimateEvent => estimateEvent.Id);
        builder.Property(estimateEvent => estimateEvent.Id).ValueGeneratedNever();

        // The events of a deleted Estimate mean nothing, so they go with it.
        builder.HasOne<Estimate>()
            .WithMany()
            .HasForeignKey(estimateEvent => estimateEvent.EstimateId)
            .HasConstraintName(EstimateForeignKeyName)
            .OnDelete(DeleteBehavior.Cascade);

        // No cascade from the Provider: SQL Server refuses a second cascade path (Providers to Estimates to EstimateEvents).
        builder.HasOne<Provider>()
            .WithMany()
            .HasForeignKey(estimateEvent => estimateEvent.ProviderId)
            .OnDelete(DeleteBehavior.Restrict);

        // Stored by name, so the rows read well and the enum order can change.
        builder.Property(estimateEvent => estimateEvent.Type).HasConversion<string>().HasMaxLength(TypeMaxLength).IsRequired();
        builder.Property(estimateEvent => estimateEvent.OccurredAt).IsRequired();
        builder.Property(estimateEvent => estimateEvent.On).IsRequired();
        builder.Property(estimateEvent => estimateEvent.Comment).HasMaxLength(EstimateRules.CommentMaxLength);
    }
}