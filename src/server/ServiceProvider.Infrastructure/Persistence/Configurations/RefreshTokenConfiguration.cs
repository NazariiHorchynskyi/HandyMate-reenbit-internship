using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

using ServiceProvider.Infrastructure.Identity;

namespace ServiceProvider.Infrastructure.Persistence.Configurations;

internal sealed class RefreshTokenConfiguration : IEntityTypeConfiguration<RefreshToken>
{
    public void Configure(EntityTypeBuilder<RefreshToken> builder)
    {
        builder.ToTable("RefreshTokens");

        builder.HasKey(t => t.Id);
        builder.Property(t => t.Id).ValueGeneratedNever();

        // binary(32): the SHA-256 hash, never the token. Unique, so a refresh finds its row with one index seek.
        builder.Property(t => t.TokenHash).HasMaxLength(RefreshToken.TokenHashLength).IsFixedLength().IsRequired();
        builder.HasIndex(t => t.TokenHash).IsUnique();

        // Every request with an access token looks up its session by FamilyId; revoking a family (sign-out, reuse of a
        // token) filters by it too. Revoking all tokens of a user (password reset or change) filters by UserId, which
        // gets its index from the foreign key below.
        builder.HasIndex(t => t.FamilyId);

        // Deleting the user deletes their tokens. No navigation property: tokens are read only by RefreshTokenStore.
        builder.HasOne<ApplicationUser>()
            .WithMany()
            .HasForeignKey(t => t.UserId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}