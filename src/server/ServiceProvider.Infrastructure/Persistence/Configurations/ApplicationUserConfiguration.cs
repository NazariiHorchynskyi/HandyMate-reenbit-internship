using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

using ServiceProvider.Infrastructure.Identity;

namespace ServiceProvider.Infrastructure.Persistence.Configurations;

/// <summary>Changes to Identity's default AspNetUsers mapping. Applied after Identity's own model.</summary>
internal sealed class ApplicationUserConfiguration : IEntityTypeConfiguration<ApplicationUser>
{
    public void Configure(EntityTypeBuilder<ApplicationUser> builder)
    {
        // Every account has an email; it is the sign-in name.
        builder.Property(u => u.Email).IsRequired();
        builder.Property(u => u.NormalizedEmail).IsRequired();

        // Identity's EmailIndex is not unique: RequireUniqueEmail only checks before insert, so two parallel
        // sign-ups could both pass. The unique index makes the database reject the second one.
        // NormalizedEmail is upper-cased, so John@x.com and john@x.com are the same account.
        builder.HasIndex(u => u.NormalizedEmail).IsUnique();
    }
}