using Microsoft.AspNetCore.DataProtection.EntityFrameworkCore;
using Microsoft.AspNetCore.Identity;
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
    private const string UnusedConnectionString = "Server=unused";

    /// <summary>
    /// Entity types that are not filtered by Provider (Design Note 1.3-T5, §2 and risk 3): they belong to the user,
    /// are read by email or by an unguessable token hash, and are never returned by a data endpoint.
    /// Adding a type here is a deliberate, reviewed decision; Provider-owned data implements IProviderOwned instead.
    /// </summary>
    private static readonly Type[] NotIsolatedByProvider =
    [
        typeof(ApplicationUser),
        typeof(IdentityUserClaim<Guid>),
        typeof(IdentityUserLogin<Guid>),
        typeof(IdentityUserToken<Guid>),
        typeof(RefreshToken),
        typeof(DataProtectionKey), // The key ring of the API itself (1.3-T8): no Provider data, only keys (wrapped with Key Vault on staging).
    ];

    [Fact]
    public void Every_entity_type_is_isolated_by_Provider_or_allowlisted()
    {
        var model = GetAppDbContextModel();

        var unisolated = FindUnisolatedEntityTypes(model, NotIsolatedByProvider);

        Assert.True(
            unisolated.Count == 0,
            $"Entity types without the {AppDbContext.ProviderIsolationFilter} query filter: {string.Join(", ", unisolated)}. "
            + $"Implement {nameof(IProviderOwned)} for Provider-owned data, or add the type to {nameof(NotIsolatedByProvider)} with a reason.");
        Assert.NotNull(model.FindEntityType(typeof(Provider))!.FindDeclaredQueryFilter(AppDbContext.ProviderIsolationFilter));
    }

    [Fact]
    public void Every_IProviderOwned_type_has_the_isolation_filter()
    {
        var model = GetAppDbContextModel();

        var unfiltered = model.GetEntityTypes()
            .Where(t => typeof(IProviderOwned).IsAssignableFrom(t.ClrType) && !HasIsolationFilter(t))
            .Select(t => t.DisplayName())
            .ToList();

        Assert.Empty(unfiltered);
    }

    [Fact]
    public void Shared_setup_puts_the_isolation_filter_on_an_IProviderOwned_type()
    {
        // AppDbContext has no Provider-owned type yet; the test-only context runs the same setup.
        // Builds the model only; nothing connects.
        using var context = IsolationTestDbContext.Create(UnusedConnectionString, currentProviderId: null);
        var testItem = GetDesignTimeModel(context).FindEntityType(typeof(TestItem))!;

        Assert.True(HasIsolationFilter(testItem));
    }

    [Fact]
    public void Isolation_check_names_an_entity_type_that_is_neither_filtered_nor_allowlisted()
    {
        // The check above, on a model with one new, plain entity type.
        using var context = new UnlistedEntityDbContext(
            new DbContextOptionsBuilder<UnlistedEntityDbContext>().UseSqlServer(UnusedConnectionString).Options);
        var model = GetDesignTimeModel(context);

        var unisolated = FindUnisolatedEntityTypes(model, NotIsolatedByProvider);

        Assert.Equal([nameof(UnlistedEntity)], unisolated);
    }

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

    private static List<string> FindUnisolatedEntityTypes(IModel model, IReadOnlyCollection<Type> allowlist) =>
        model.GetEntityTypes()
            .Where(t => !HasIsolationFilter(t) && !allowlist.Contains(t.ClrType))
            .Select(t => t.DisplayName())
            .Order(StringComparer.Ordinal)
            .ToList();

    // On the root type: a filter set there applies to derived types too.
    private static bool HasIsolationFilter(IEntityType entityType) =>
        entityType.GetRootType().FindDeclaredQueryFilter(AppDbContext.ProviderIsolationFilter) is not null;

    private static IModel GetAppDbContextModel()
    {
        using var services = InfrastructureServices.Build();
        using var scope = services.CreateScope();
        return GetDesignTimeModel(scope.ServiceProvider.GetRequiredService<AppDbContext>());
    }

    private static IModel GetDesignTimeModel(DbContext context) => context.GetService<IDesignTimeModel>().Model;

    private sealed class UnlistedEntity
    {
        public Guid Id { get; set; }
    }

    private sealed class UnlistedEntityDbContext(DbContextOptions<UnlistedEntityDbContext> options) : DbContext(options)
    {
        public DbSet<UnlistedEntity> UnlistedEntities => Set<UnlistedEntity>();
    }
}