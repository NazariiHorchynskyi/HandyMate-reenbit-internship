using Microsoft.AspNetCore.DataProtection.EntityFrameworkCore;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Metadata;
using Microsoft.Extensions.DependencyInjection;

using ServiceProvider.Domain.Estimates;
using ServiceProvider.Domain.Invoices;
using ServiceProvider.Domain.Jobs;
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
    public void Isolation_check_names_an_owned_type_whose_owner_has_no_isolation_filter()
    {
        // The owner is allowlisted, so only the rule for owned types is checked: the owner's allowlisting does not
        // cover its owned rows; only the owner's isolation filter does.
        using var context = new UnfilteredOwnerDbContext(
            new DbContextOptionsBuilder<UnfilteredOwnerDbContext>().UseSqlServer(UnusedConnectionString).Options);
        var model = GetDesignTimeModel(context);

        var unisolated = FindUnisolatedEntityTypes(model, [.. NotIsolatedByProvider, typeof(UnfilteredOwner)]);

        var owned = model.GetEntityTypes().Single(t => t.ClrType == typeof(OwnedItem));
        Assert.Equal([owned.DisplayName()], unisolated);
    }

    [Fact]
    public void Provider_phones_are_owned_by_Provider_in_their_own_table()
    {
        var model = GetAppDbContextModel();

        var phones = model.GetEntityTypes().Single(t => t.ClrType == typeof(ProviderPhone));

        Assert.True(phones.IsOwned());
        Assert.Equal(typeof(Provider), phones.FindOwnership()!.PrincipalEntityType.ClrType);
        Assert.Equal("ProviderPhones", phones.GetTableName());
        Assert.Equal(["ProviderId", nameof(ProviderPhone.Position)], phones.FindPrimaryKey()!.Properties.Select(p => p.Name));
        Assert.Equal("varchar(10)", phones.FindProperty(nameof(ProviderPhone.Number))!.GetColumnType());
        Assert.Equal(DeleteBehavior.Cascade, phones.FindOwnership()!.DeleteBehavior);
    }

    [Fact]
    public void Provider_Version_is_a_concurrency_token_with_default_0()
    {
        var version = GetEntityType<Provider>().FindProperty(nameof(Provider.Version))!;

        Assert.True(version.IsConcurrencyToken);
        Assert.Equal(0, version.GetDefaultValue());
    }

    [Fact]
    public void Invoice_Version_is_a_concurrency_token_with_default_0_and_its_Line_items_are_owned_in_their_own_table()
    {
        var invoice = GetAppDbContextModel().GetEntityTypes().SingleOrDefault(type => type.ClrType == typeof(Invoice));
        Assert.NotNull(invoice);
        var version = invoice.FindProperty(nameof(Invoice.Version))!;
        var items = GetAppDbContextModel().GetEntityTypes().Single(type => type.ClrType == typeof(InvoiceLineItem));

        Assert.True(version.IsConcurrencyToken);
        Assert.Equal(0, version.GetDefaultValue());
        Assert.Equal(("Invoices", "InvoiceLineItems", true), (invoice.GetTableName(), items.GetTableName(), items.IsOwned()));
    }

    [Fact]
    public void Estimate_Version_is_a_concurrency_token_with_default_0()
    {
        var version = GetEntityType<Estimate>().FindProperty(nameof(Estimate.Version))!;

        Assert.True(version.IsConcurrencyToken);
        Assert.Equal(0, version.GetDefaultValue());
    }

    [Fact]
    public void Job_Version_and_the_owned_Visit_Version_are_concurrency_tokens_with_default_0()
    {
        var jobVersion = GetEntityType<Job>().FindProperty(nameof(Job.Version))!;
        var visits = GetAppDbContextModel().GetEntityTypes().Single(t => t.ClrType == typeof(Visit));
        var visitVersion = visits.FindProperty(nameof(Visit.Version))!;

        Assert.True(jobVersion.IsConcurrencyToken);
        Assert.Equal(0, jobVersion.GetDefaultValue());
        Assert.True(visits.IsOwned());
        Assert.True(visitVersion.IsConcurrencyToken);
        Assert.Equal(0, visitVersion.GetDefaultValue());
    }

    [Fact]
    public void Provider_logo_blob_name_is_one_nullable_nvarchar_200_column_on_Providers()
    {
        var logo = GetEntityType<Provider>().FindProperty(nameof(Provider.LogoBlobName))!;

        Assert.Equal("LogoBlobName", logo.GetColumnName());
        Assert.Equal("nvarchar(200)", logo.GetColumnType());
        Assert.Equal(200, logo.GetMaxLength());
        Assert.True(logo.IsNullable);
        Assert.False(logo.IsConcurrencyToken);
    }

    [Fact]
    public void Provider_address_is_one_nullable_nvarchar_100_column_on_Providers()
    {
        var provider = GetEntityType<Provider>();

        var address = provider.FindProperty(nameof(Provider.Address))!;

        Assert.Equal("Address", address.GetColumnName());
        Assert.Equal("nvarchar(100)", address.GetColumnType());
        Assert.True(address.IsNullable);

        // The address is not split into parts: the only complex property is the Tax settings.
        Assert.Equal(nameof(Provider.TaxSettings), Assert.Single(provider.GetComplexProperties()).Name);
    }

    [Fact]
    public void Provider_tax_settings_are_two_columns_on_Providers()
    {
        var tax = GetEntityType<Provider>().FindComplexProperty(nameof(Provider.TaxSettings))!;
        var name = tax.ComplexType.FindProperty(nameof(TaxSettings.Name))!;
        var rate = tax.ComplexType.FindProperty(nameof(TaxSettings.Rate))!;

        Assert.False(tax.IsNullable);
        Assert.Equal("TaxName", name.GetColumnName());
        Assert.Equal("nvarchar(30)", name.GetColumnType());
        Assert.True(name.IsNullable);
        Assert.Equal("TaxRate", rate.GetColumnName());
        Assert.Equal("decimal(6,3)", rate.GetColumnType());
        Assert.False(rate.IsNullable);
        Assert.Equal(0m, rate.GetDefaultValue());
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

    // An owned type (e.g. the Provider's phones) cannot be queried on its own, only through its owner, so the owner's
    // filter covers it. Accepted only when the owner itself has the filter: an allowlisted owner does not count.
    private static List<string> FindUnisolatedEntityTypes(IModel model, IReadOnlyCollection<Type> allowlist) =>
        model.GetEntityTypes()
            .Where(t => !HasIsolationFilter(t) && !IsOwnedByIsolatedType(t) && !allowlist.Contains(t.ClrType))
            .Select(t => t.DisplayName())
            .Order(StringComparer.Ordinal)
            .ToList();

    private static bool IsOwnedByIsolatedType(IEntityType entityType) =>
        entityType.FindOwnership()?.PrincipalEntityType is { } owner
        && (HasIsolationFilter(owner) || IsOwnedByIsolatedType(owner));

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

    private sealed class UnfilteredOwner
    {
        public Guid Id { get; set; }

        public List<OwnedItem> Items { get; } = [];
    }

    private sealed class OwnedItem
    {
        public int Position { get; set; }
    }

    private sealed class UnfilteredOwnerDbContext(DbContextOptions<UnfilteredOwnerDbContext> options) : DbContext(options)
    {
        public DbSet<UnfilteredOwner> Owners => Set<UnfilteredOwner>();

        protected override void OnModelCreating(ModelBuilder modelBuilder) =>
            modelBuilder.Entity<UnfilteredOwner>().OwnsMany(o => o.Items);
    }
}