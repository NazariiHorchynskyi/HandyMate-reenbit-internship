using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

using ServiceProvider.Domain.Providers;

namespace ServiceProvider.Infrastructure.Persistence.Configurations;

/// <summary>
/// When the Provider last opened each tab of the Estimates and Invoices screen (Story 6.7, Design Note 6.7-T1, decision B1):
/// at most two rows per Provider, keyed by the Provider and the tab. Deliberately not two columns on <c>Providers</c>, which
/// would raise <c>Provider.Version</c>. The isolation filter and the <c>ProviderId</c> concurrency token are added for every
/// <see cref="IProviderOwned"/> type by <see cref="ProviderIsolation"/>, not here.
/// </summary>
internal sealed class ProviderTabSeenConfiguration : IEntityTypeConfiguration<ProviderTabSeen>
{
    // "Estimates" is the longest tab today; room for longer ones later.
    private const int TabMaxLength = 20;

    private const string TabCheckName = "CK_ProviderTabSeen_Tab";

    private static readonly string TabCheckSql =
        $"[Tab] IN ({string.Join(", ", Enum.GetNames<ProviderTab>().Select(name => $"N'{name}'"))})";

    public void Configure(EntityTypeBuilder<ProviderTabSeen> builder)
    {
        // Built from the enum, so a new tab changes the model and needs a migration that changes the CHECK.
        builder.ToTable("ProviderTabSeen", table => table.HasCheckConstraint(TabCheckName, TabCheckSql));

        // One row per Provider and tab: the key is also what makes a second write an update, never a second row.
        builder.HasKey(seen => new { seen.ProviderId, seen.Tab });

        builder.HasOne<Provider>()
            .WithMany()
            .HasForeignKey(seen => seen.ProviderId)
            .OnDelete(DeleteBehavior.Cascade);

        // Stored by name, so the rows read well and the enum order can change.
        builder.Property(seen => seen.Tab).HasConversion<string>().HasMaxLength(TabMaxLength).IsRequired();
        builder.Property(seen => seen.SeenAt).IsRequired();
    }
}