using System.Linq.Expressions;

using Microsoft.EntityFrameworkCore;

using ServiceProvider.Domain.Providers;

namespace ServiceProvider.Infrastructure.Persistence;

/// <summary>
/// The read side of the isolation between Providers, shared by every isolated context:
/// the <see cref="AppDbContext.ProviderIsolationFilter"/> named query filter on every
/// <see cref="IProviderOwned"/> entity type. The write side is <see cref="ProviderIsolationSaveChangesInterceptor"/>.
/// </summary>
internal static class ProviderIsolation
{
    /// <summary>
    /// Adds <c>e =&gt; context.CurrentProviderId != null &amp;&amp; e.ProviderId == context.CurrentProviderId</c>
    /// to every <see cref="IProviderOwned"/> entity type already in the model, and makes its <c>ProviderId</c> a
    /// concurrency token. Call it at the end of
    /// <c>OnModelCreating</c>, after every entity type is added.
    /// </summary>
    /// <param name="builder">The model being built.</param>
    /// <param name="context">
    /// The context building the model. The filter reads its member, typed as <see cref="IProviderIsolatedContext"/>:
    /// EF Core replaces an expression of the context's type with the context running the query and reads the member
    /// into a query parameter per query, so the shared model never keeps the first context's Provider.
    /// </param>
    public static void ApplyOwnedFilters(ModelBuilder builder, IProviderIsolatedContext context)
    {
        ArgumentNullException.ThrowIfNull(builder);
        ArgumentNullException.ThrowIfNull(context);

        var currentProviderId = Expression.Property(
            Expression.Constant(context, typeof(IProviderIsolatedContext)),
            nameof(IProviderIsolatedContext.CurrentProviderId));

        // A filter can only be set on a root type; it applies to derived types too.
        var ownedTypes = builder.Model.GetEntityTypes()
            .Where(t => t.BaseType is null && !t.IsOwned() && typeof(IProviderOwned).IsAssignableFrom(t.ClrType))
            .ToList();

        foreach (var entityType in ownedTypes)
        {
            var entity = Expression.Parameter(entityType.ClrType, "e");

            // EF.Property reads the mapped ProviderId property by name. The entity must expose it as a normal property
            // (e.g. with a private setter): EF Core does not map an explicit interface implementation by convention.
            var providerId = Expression.Call(
                typeof(EF),
                nameof(EF.Property),
                [typeof(Guid)],
                entity,
                Expression.Constant(nameof(IProviderOwned.ProviderId)));

            var filter = Expression.Lambda(
                Expression.AndAlso(
                    Expression.NotEqual(currentProviderId, Expression.Constant(null, typeof(Guid?))),
                    Expression.Equal(Expression.Convert(providerId, typeof(Guid?)), currentProviderId)),
                entity);

            var entityBuilder = builder.Entity(entityType.ClrType);
            entityBuilder.HasQueryFilter(AppDbContext.ProviderIsolationFilter, filter);

            entityBuilder.Property(nameof(IProviderOwned.ProviderId)).IsConcurrencyToken();
        }
    }
}