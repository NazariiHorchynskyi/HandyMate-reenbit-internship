using Microsoft.AspNetCore.DataProtection.EntityFrameworkCore;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

using ServiceProvider.Application.Providers;
using ServiceProvider.Domain.CatalogItems;
using ServiceProvider.Domain.Customers;
using ServiceProvider.Domain.Estimates;
using ServiceProvider.Domain.Invoices;
using ServiceProvider.Domain.Jobs;
using ServiceProvider.Domain.Notifications;
using ServiceProvider.Domain.Providers;
using ServiceProvider.Infrastructure.Identity;

namespace ServiceProvider.Infrastructure.Persistence;

/// <summary>
/// EF Core session for the application's SQL Server database, including the Identity user tables.
/// </summary>
/// <remarks>
/// <para>
/// <see cref="IdentityUserContext{TUser, TKey}"/> maps users, claims, logins and tokens, without role tables:
/// no story needs roles yet. Switch to IdentityDbContext when one does (e.g. Epic 10 Admin).
/// </para>
/// <para>
/// <b>Queries on <see cref="Providers"/> and on every Provider-owned entity are filtered by Provider, invisibly.</b>
/// The named query filter <see cref="ProviderIsolationFilter"/> limits <see cref="Providers"/> and every
/// <see cref="IProviderOwned"/> entity to the current Provider (<see cref="ICurrentProvider"/>, from the access token),
/// so another Provider's id finds nothing, exactly like a missing id.
/// <c>Users</c>, <see cref="RefreshTokens"/> and the other Identity tables are not filtered; a new entity type must
/// be <see cref="IProviderOwned"/> or be added to the allowlist in <c>AppDbContextModelTests</c>. With no current
/// Provider (<see cref="NoCurrentProvider"/>) the filter fails closed: nothing is found.
/// </para>
/// <para>
/// <b>Saves are guarded too.</b> <see cref="ProviderIsolationSaveChangesInterceptor"/>, added in
/// <see cref="OnConfiguring"/>
/// </para>
/// </remarks>
public sealed class AppDbContext(DbContextOptions<AppDbContext> options, ICurrentProvider currentProvider)
    : IdentityUserContext<ApplicationUser, Guid>(options), IProviderIsolatedContext, IDataProtectionKeyContext
{
    /// <summary>The name of the query filter that limits reads to the current Provider.</summary>
    public const string ProviderIsolationFilter = "ProviderIsolation";

    public DbSet<Provider> Providers => Set<Provider>();

    /// <summary>Customers (Story 2.1): Provider-owned, so filtered and guarded like every <see cref="IProviderOwned"/> entity.</summary>
    public DbSet<Customer> Customers => Set<Customer>();

    /// <summary>Catalog items, My Items (Story 2.4): Provider-owned, so filtered and guarded like every <see cref="IProviderOwned"/> entity.</summary>
    public DbSet<CatalogItem> CatalogItems => Set<CatalogItem>();

    /// <summary>
    /// Jobs with their Visits (Story 3.1): Provider-owned, so filtered and guarded like every <see cref="IProviderOwned"/>
    /// entity. The Visits are owned by their Job and have no set of their own, so they are only ever read through it.
    /// </summary>
    public DbSet<Job> Jobs => Set<Job>();

    /// <summary>
    /// Estimates with their Line items (Story 4.1): Provider-owned, so filtered and guarded like every <see cref="IProviderOwned"/>
    /// entity. The Line items are owned by their Estimate and have no set of their own.
    /// </summary>
    public DbSet<Estimate> Estimates => Set<Estimate>();

    /// <summary>The append-only record of the Customer's answers (Story 4.8): Provider-owned, so filtered and guarded like every <see cref="IProviderOwned"/> entity.</summary>
    public DbSet<EstimateEvent> EstimateEvents => Set<EstimateEvent>();

    /// <summary>
    /// Invoices with their Line items (Story 5.1): Provider-owned, so filtered and guarded like every <see cref="IProviderOwned"/>
    /// entity. The Line items are owned by their Invoice and have no set of their own.
    /// </summary>
    public DbSet<Invoice> Invoices => Set<Invoice>();

    /// <summary>The append-only record of the Customer's answers to an Invoice (Story 5.9): Provider-owned, so filtered and guarded like every <see cref="IProviderOwned"/> entity.</summary>
    public DbSet<InvoiceEvent> InvoiceEvents => Set<InvoiceEvent>();

    /// <summary>
    /// The Provider's notifications (Story 6.7): Provider-owned, so filtered and guarded like every <see cref="IProviderOwned"/>
    /// entity. One row per Customer answer, with the values copied; reading the list only sets <c>ReadAt</c>.
    /// </summary>
    public DbSet<Notification> Notifications => Set<Notification>();

    /// <summary>When the Provider last opened each tab of the Estimates and Invoices screen (Story 6.7): Provider-owned, so filtered and guarded like every <see cref="IProviderOwned"/> entity.</summary>
    public DbSet<ProviderTabSeen> ProviderTabSeen => Set<ProviderTabSeen>();

    /// <summary>Refresh tokens as SHA-256 hashes (Story 1.3).</summary>
    public DbSet<RefreshToken> RefreshTokens => Set<RefreshToken>();

    // A member of the context, not the captured ICurrentProvider: the model (and its filters) is built once and
    // shared by every context, and EF Core turns a context member into a query parameter read per query.
    private Guid? CurrentProviderId => currentProvider.ProviderId ?? _actingProviderId;

    Guid? IProviderIsolatedContext.CurrentProviderId => CurrentProviderId;

    // Set only by ActAsProvider, for a context with nobody signed in.
    private Guid? _actingProviderId;

    /// <summary>
    /// Makes this context act as <paramref name="providerId"/> for the rest of its life (Design Note 4.8-T1, decision 1): the
    /// one way to write with nobody signed in, used only by <see cref="PublicEstimateRepository"/> with the Provider of the
    /// Estimate found by its token. Throws when a Provider is signed in, or when it already acts as another Provider.
    /// </summary>
    /// <exception cref="ArgumentException"><paramref name="providerId"/> is empty.</exception>
    /// <exception cref="InvalidOperationException">A Provider is signed in, or the context already acts as another Provider.</exception>
    internal void ActAsProvider(Guid providerId)
    {
        if (providerId == Guid.Empty)
        {
            throw new ArgumentException("A Provider id is required.", nameof(providerId));
        }

        if (currentProvider.ProviderId is not null)
        {
            throw new InvalidOperationException("A context with a signed-in Provider can't act as a Provider.");
        }

        if (_actingProviderId is { } acting && acting != providerId)
        {
            throw new InvalidOperationException("The context already acts as another Provider.");
        }

        _actingProviderId = providerId;
    }

    protected override void OnConfiguring(DbContextOptionsBuilder optionsBuilder)
    {
        // Here, not in AddDbContext: every context, from DI or made by hand, gets the save guard.
        optionsBuilder.AddInterceptors(ProviderIsolationSaveChangesInterceptor.Instance);
    }

    /// <summary>
    /// The Data Protection key ring, shared by every API instance, so a link made by one container is valid in another
    /// and after a restart. On staging each key is wrapped with a Key Vault key before it is stored.
    /// </summary>
    public DbSet<DataProtectionKey> DataProtectionKeys => Set<DataProtectionKey>();

    protected override void OnModelCreating(ModelBuilder builder)
    {
        // Identity's model first, so the configurations below can change it (e.g. the unique email index).
        base.OnModelCreating(builder);

        // Picks up every IEntityTypeConfiguration<T> in this assembly.
        builder.ApplyConfigurationsFromAssembly(typeof(AppDbContext).Assembly);

        // Here, not in ProviderConfiguration: the filter has to read this context's current Provider.
        builder.Entity<Provider>().HasQueryFilter(
            ProviderIsolationFilter,
            p => CurrentProviderId != null && p.Id == CurrentProviderId);

        // The same filter on every Provider-owned entity.
        ProviderIsolation.ApplyOwnedFilters(builder, this);
    }
}