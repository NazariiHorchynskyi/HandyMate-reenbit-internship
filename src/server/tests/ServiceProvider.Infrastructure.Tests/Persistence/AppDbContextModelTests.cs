using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Metadata;
using Microsoft.Extensions.DependencyInjection;

using ServiceProvider.Domain.Providers;
using ServiceProvider.Infrastructure.Identity;
using ServiceProvider.Infrastructure.Persistence;

namespace ServiceProvider.Infrastructure.Tests.Persistence;

/// <summary>Checks the EF model (what the migration is generated from); no database is needed.</summary>
public sealed class AppDbContextModelTests
{
    [Fact]
    public void User_NormalizedEmail_HasUniqueIndex()
    {
        var user = GetEntityType<ApplicationUser>();

        var index = Assert.Single(user.GetIndexes(), i => IsOn(i, nameof(ApplicationUser.NormalizedEmail)));

        Assert.True(index.IsUnique);
    }

    [Fact]
    public void Provider_UserId_HasUniqueIndex()
    {
        var provider = GetEntityType<Provider>();

        var index = Assert.Single(provider.GetIndexes(), i => IsOn(i, nameof(Provider.UserId)));

        Assert.True(index.IsUnique);
    }

    [Fact]
    public void Provider_UserId_IsForeignKeyToUser_WithCascadeDelete()
    {
        var provider = GetEntityType<Provider>();

        var foreignKey = Assert.Single(provider.GetForeignKeys());

        Assert.Equal(typeof(ApplicationUser), foreignKey.PrincipalEntityType.ClrType);
        Assert.Equal(nameof(Provider.UserId), Assert.Single(foreignKey.Properties).Name);
        Assert.True(foreignKey.IsUnique);
        Assert.Equal(DeleteBehavior.Cascade, foreignKey.DeleteBehavior);
    }

    [Fact]
    public void RefreshToken_TokenHash_IsBinary32_WithUniqueIndex()
    {
        var token = GetEntityType<RefreshToken>();

        var hash = token.FindProperty(nameof(RefreshToken.TokenHash))!;
        var index = Assert.Single(token.GetIndexes(), i => IsOn(i, nameof(RefreshToken.TokenHash)));

        Assert.Equal("binary(32)", hash.GetColumnType());
        Assert.True(index.IsUnique);
    }

    [Theory]
    [InlineData(nameof(RefreshToken.FamilyId))]
    [InlineData(nameof(RefreshToken.UserId))]
    public void RefreshToken_RevokeFilters_HaveIndexes(string propertyName)
    {
        var token = GetEntityType<RefreshToken>();

        var index = Assert.Single(token.GetIndexes(), i => IsOn(i, propertyName));

        Assert.False(index.IsUnique);
    }

    [Fact]
    public void RefreshToken_UserId_IsForeignKeyToUser_WithCascadeDelete()
    {
        var token = GetEntityType<RefreshToken>();

        var foreignKey = Assert.Single(token.GetForeignKeys());

        Assert.Equal(typeof(ApplicationUser), foreignKey.PrincipalEntityType.ClrType);
        Assert.Equal(nameof(RefreshToken.UserId), Assert.Single(foreignKey.Properties).Name);
        Assert.False(foreignKey.IsUnique);
        Assert.Equal(DeleteBehavior.Cascade, foreignKey.DeleteBehavior);
    }

    private static bool IsOn(IReadOnlyIndex index, string propertyName) =>
        index.Properties.Count == 1 && index.Properties[0].Name == propertyName;

    private static IEntityType GetEntityType<T>()
    {
        using var services = InfrastructureServices.Build();
        using var scope = services.CreateScope();
        var context = scope.ServiceProvider.GetRequiredService<AppDbContext>();

        // The design-time model keeps all metadata (index uniqueness, delete behaviour) that migrations use.
        var model = context.GetService<IDesignTimeModel>().Model;

        return model.FindEntityType(typeof(T))
            ?? throw new InvalidOperationException($"{typeof(T).Name} is not in the model.");
    }
}