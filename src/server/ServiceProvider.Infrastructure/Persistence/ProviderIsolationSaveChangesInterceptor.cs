using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.ChangeTracking;
using Microsoft.EntityFrameworkCore.Diagnostics;

using ServiceProvider.Domain.Providers;

namespace ServiceProvider.Infrastructure.Persistence;

/// <summary>
/// The write side of the isolation between Providers: before
/// <c>SaveChanges</c>, refuses every write to another Provider's rows and stamps new
/// <see cref="IProviderOwned"/> rows with the current Provider.
/// </summary>
/// <remarks>
/// <para>
/// The guard checks a Modified or Deleted row's original <c>ProviderId</c>, which a detached stub attached with
/// <c>Update</c>/<c>Attach</c>/<c>Remove</c> sets itself. <see cref="ProviderIsolation"/> therefore also makes
/// <c>ProviderId</c> a concurrency token: the UPDATE or DELETE matches <c>ProviderId</c> too, so a stub with another
/// Provider's id changes no row and SaveChanges throws <see cref="DbUpdateConcurrencyException"/>.
/// </para>
/// <para>
/// Stateless: it reads the current Provider from the saving context (<see cref="IProviderIsolatedContext"/>), so
/// one instance serves every context. Each isolated context adds it in <c>OnConfiguring</c>, so a context made by
/// hand cannot skip it. <c>ExecuteUpdate</c>/<c>ExecuteDelete</c> do not call <c>SaveChanges</c>, so this guard does
/// not see them. They are queries, so the query filter limits which rows they touch, but not the values they write:
/// <c>ExecuteUpdate</c> must never set <c>ProviderId</c>, or it moves rows to another Provider.
/// </para>
/// </remarks>
internal sealed class ProviderIsolationSaveChangesInterceptor : SaveChangesInterceptor
{
    public static readonly ProviderIsolationSaveChangesInterceptor Instance = new();

    private ProviderIsolationSaveChangesInterceptor()
    {
    }

    public override InterceptionResult<int> SavingChanges(DbContextEventData eventData, InterceptionResult<int> result)
    {
        ArgumentNullException.ThrowIfNull(eventData);

        Guard(eventData.Context);
        return result;
    }

    public override ValueTask<InterceptionResult<int>> SavingChangesAsync(
        DbContextEventData eventData,
        InterceptionResult<int> result,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(eventData);

        Guard(eventData.Context);
        return ValueTask.FromResult(result);
    }

    private static void Guard(DbContext? context)
    {
        // Fail closed: a context this guard cannot read a Provider from saves nothing.
        if (context is not IProviderIsolatedContext isolatedContext)
        {
            throw new InvalidOperationException(
                $"{context?.GetType().Name ?? "A context"} does not implement {nameof(IProviderIsolatedContext)}; the Provider isolation guard cannot check its changes.");
        }

        Guid? currentProviderId = isolatedContext.CurrentProviderId is { } id && id != Guid.Empty ? id : null;

        // Entries() detects changes first (SaveChanges does that only after this interceptor).
        // A list: setting ProviderId below may fix up navigations while iterating.
        foreach (var entry in context.ChangeTracker.Entries().ToList())
        {
            switch (entry.Entity)
            {
                case IProviderOwned:
                    GuardOwned(entry, currentProviderId);
                    break;
                case Provider provider:
                    GuardProvider(entry, provider, currentProviderId);
                    break;
            }
        }
    }

    private static void GuardOwned(EntityEntry entry, Guid? currentProviderId)
    {
        if (entry.State is not (EntityState.Added or EntityState.Modified or EntityState.Deleted))
        {
            return;
        }

        if (currentProviderId is not { } current)
        {
            throw Refused(entry, "there is no current Provider");
        }

        var providerId = entry.Property(nameof(IProviderOwned.ProviderId));

        if (entry.State == EntityState.Added)
        {
            var newProviderId = (Guid)providerId.CurrentValue!;
            if (newProviderId == Guid.Empty)
            {
                providerId.CurrentValue = current;
            }
            else if (newProviderId != current)
            {
                throw Refused(entry, "the row belongs to another Provider");
            }

            return;
        }

        // Modified or Deleted: the row as loaded must be the current Provider's, and it must stay so.
        var originalProviderId = (Guid)providerId.OriginalValue!;
        if (originalProviderId != current)
        {
            throw Refused(entry, "the row belongs to another Provider");
        }

        if ((Guid)providerId.CurrentValue! != originalProviderId)
        {
            throw Refused(entry, "a row never moves to another Provider");
        }
    }

    private static void GuardProvider(EntityEntry entry, Provider provider, Guid? currentProviderId)
    {
        // Added is allowed: sign-up creates a Provider before anybody is signed in.
        if (entry.State is (EntityState.Modified or EntityState.Deleted) && provider.Id != currentProviderId)
        {
            throw Refused(entry, "it is not the current Provider");
        }
    }

    private static InvalidOperationException Refused(EntityEntry entry, string reason) =>
        new($"Provider isolation refused to save a {entry.State} {entry.Metadata.ClrType.Name}: {reason}.");
}