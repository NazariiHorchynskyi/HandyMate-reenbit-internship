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

        // One user has exactly one Provider: FK to AspNetUsers plus a unique index on UserId.
        // No navigation properties, so the Domain entity does not know about Identity.
        builder.HasOne<ApplicationUser>()
            .WithOne()
            .HasForeignKey<Provider>(p => p.UserId)
            .OnDelete(DeleteBehavior.Cascade);
        builder.HasIndex(p => p.UserId).IsUnique();
    }
}