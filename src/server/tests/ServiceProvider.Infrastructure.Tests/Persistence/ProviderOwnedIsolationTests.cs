using Microsoft.EntityFrameworkCore;

using ServiceProvider.Infrastructure.Persistence;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Infrastructure.Tests.Persistence;

/// <summary>
/// The generic isolation of Provider-owned entities (Design Note 1.3-T5, decisions A and 6, §2 write table): the
/// <see cref="AppDbContext.ProviderIsolationFilter"/> filter and <see cref="ProviderIsolationSaveChangesInterceptor"/>,
/// on <see cref="IsolationTestDbContext"/> in the test SQL Server container (<see cref="SqlServerTestDatabase"/>).
/// </summary>
/// <remarks>Every context here is made by hand, without DI. Each test uses new Provider ids, so tests share the database.</remarks>
public sealed class ProviderOwnedIsolationTests
{
    // Reads

    [Fact]
    public async Task Each_Provider_reads_only_its_own_rows()
    {
        var (providerA, providerB) = (Guid.NewGuid(), Guid.NewGuid());
        var itemA = await SeedAsync(providerA);
        var itemB = await SeedAsync(providerB);

        await using var asA = await IsolationTestDbContext.CreateAsync(providerA);
        await using var asB = await IsolationTestDbContext.CreateAsync(providerB);

        // No Where: the filter alone limits the whole (shared) table to the Provider's one row.
        Assert.Equal([itemA.Id], await asA.TestItems.Select(i => i.Id).ToListAsync());
        Assert.Equal([itemB.Id], await asB.TestItems.Select(i => i.Id).ToListAsync());
        Assert.Null(await asA.TestItems.SingleOrDefaultAsync(i => i.Id == itemB.Id));
        Assert.Null(await asA.TestItems.FindAsync(itemB.Id));
    }

    [Fact]
    public async Task No_current_Provider_reads_no_rows()
    {
        var item = await SeedAsync(Guid.NewGuid());

        await using var anonymous = await IsolationTestDbContext.CreateAsync(currentProviderId: null);

        Assert.False(await anonymous.TestItems.AnyAsync());
        Assert.Null(await anonymous.TestItems.SingleOrDefaultAsync(i => i.Id == item.Id));
    }

    [Fact]
    public async Task Contexts_for_different_Providers_in_one_process_each_use_their_own_id()
    {
        // The model, with its filters, is built once per context type and shared. A filter that captured the first
        // context's Provider would show the second context the first one's rows.
        var (providerA, providerB) = (Guid.NewGuid(), Guid.NewGuid());
        var itemA = await SeedAsync(providerA);
        var itemB = await SeedAsync(providerB);

        await using var asA = await IsolationTestDbContext.CreateAsync(providerA);
        Assert.Equal([itemA.Id], await asA.TestItems.Select(i => i.Id).ToListAsync());

        await using var asB = await IsolationTestDbContext.CreateAsync(providerB);
        Assert.Equal([itemB.Id], await asB.TestItems.Select(i => i.Id).ToListAsync());

        Assert.Equal([itemA.Id], await asA.TestItems.Select(i => i.Id).ToListAsync());
    }

    // Writes: Added

    [Fact]
    public async Task Added_with_an_empty_ProviderId_gets_the_current_Provider()
    {
        var providerA = Guid.NewGuid();
        var item = TestItem.Create("new");

        await using (var asA = await IsolationTestDbContext.CreateAsync(providerA))
        {
            asA.TestItems.Add(item);
            await asA.SaveChangesAsync();
        }

        Assert.Equal(providerA, item.ProviderId);
        Assert.Equal(providerA, (await LoadIgnoringIsolationAsync(item.Id))?.ProviderId);
    }

    [Fact]
    public async Task Added_with_the_current_ProviderId_is_saved()
    {
        var providerA = Guid.NewGuid();
        var item = TestItem.Create("new", providerA);

        await using (var asA = await IsolationTestDbContext.CreateAsync(providerA))
        {
            asA.TestItems.Add(item);
            await asA.SaveChangesAsync();
        }

        Assert.Equal(providerA, (await LoadIgnoringIsolationAsync(item.Id))?.ProviderId);
    }

    [Fact]
    public async Task Added_with_another_ProviderId_throws()
    {
        var item = TestItem.Create("foreign", providerId: Guid.NewGuid());

        await using var asA = await IsolationTestDbContext.CreateAsync(Guid.NewGuid());
        asA.TestItems.Add(item);

        await Assert.ThrowsAsync<InvalidOperationException>(() => asA.SaveChangesAsync());
        Assert.Null(await LoadIgnoringIsolationAsync(item.Id));
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task Added_with_no_current_Provider_throws(bool withProviderId)
    {
        var item = TestItem.Create("anonymous", withProviderId ? Guid.NewGuid() : Guid.Empty);

        await using var anonymous = await IsolationTestDbContext.CreateAsync(currentProviderId: null);
        anonymous.TestItems.Add(item);

        await Assert.ThrowsAsync<InvalidOperationException>(() => anonymous.SaveChangesAsync());
        Assert.Null(await LoadIgnoringIsolationAsync(item.Id));
    }

    [Fact]
    public async Task Synchronous_SaveChanges_is_guarded_too()
    {
        var item = TestItem.Create("foreign", providerId: Guid.NewGuid());

        await using var asA = await IsolationTestDbContext.CreateAsync(Guid.NewGuid());
        asA.TestItems.Add(item);

        Assert.Throws<InvalidOperationException>(() => asA.SaveChanges());
        Assert.Null(await LoadIgnoringIsolationAsync(item.Id));
    }

    // Writes: Modified and Deleted

    [Fact]
    public async Task Own_row_can_be_modified_and_deleted()
    {
        var providerA = Guid.NewGuid();
        var item = await SeedAsync(providerA);

        await using (var asA = await IsolationTestDbContext.CreateAsync(providerA))
        {
            var own = await asA.TestItems.SingleAsync(i => i.Id == item.Id);
            own.Name = "renamed";
            await asA.SaveChangesAsync();
        }

        Assert.Equal("renamed", (await LoadIgnoringIsolationAsync(item.Id))?.Name);

        await using (var asA = await IsolationTestDbContext.CreateAsync(providerA))
        {
            asA.TestItems.Remove(await asA.TestItems.SingleAsync(i => i.Id == item.Id));
            await asA.SaveChangesAsync();
        }

        Assert.Null(await LoadIgnoringIsolationAsync(item.Id));
    }

    [Theory]
    [InlineData(EntityState.Modified)]
    [InlineData(EntityState.Deleted)]
    public async Task Changing_a_foreign_row_loaded_through_the_opt_out_throws(EntityState change)
    {
        var itemB = await SeedAsync(Guid.NewGuid());

        await using var asA = await IsolationTestDbContext.CreateAsync(Guid.NewGuid());
        var foreign = await asA.TestItems
            .IgnoreQueryFilters([AppDbContext.ProviderIsolationFilter])
            .SingleAsync(i => i.Id == itemB.Id);
        Change(asA, foreign, change);

        await Assert.ThrowsAsync<InvalidOperationException>(() => asA.SaveChangesAsync());
        Assert.Equal(itemB.Name, (await LoadIgnoringIsolationAsync(itemB.Id))?.Name);
    }

    [Theory]
    [InlineData(EntityState.Modified)]
    [InlineData(EntityState.Deleted)]
    public async Task Changing_a_row_with_no_current_Provider_throws(EntityState change)
    {
        var item = await SeedAsync(Guid.NewGuid());

        await using var anonymous = await IsolationTestDbContext.CreateAsync(currentProviderId: null);
        var row = await anonymous.TestItems
            .IgnoreQueryFilters([AppDbContext.ProviderIsolationFilter])
            .SingleAsync(i => i.Id == item.Id);
        Change(anonymous, row, change);

        await Assert.ThrowsAsync<InvalidOperationException>(() => anonymous.SaveChangesAsync());
        Assert.Equal(item.Name, (await LoadIgnoringIsolationAsync(item.Id))?.Name);
    }

    [Fact]
    public async Task Moving_own_row_to_another_Provider_throws()
    {
        var providerA = Guid.NewGuid();
        var item = await SeedAsync(providerA);

        await using var asA = await IsolationTestDbContext.CreateAsync(providerA);
        var own = await asA.TestItems.SingleAsync(i => i.Id == item.Id);
        asA.Entry(own).Property(i => i.ProviderId).CurrentValue = Guid.NewGuid();

        await Assert.ThrowsAsync<InvalidOperationException>(() => asA.SaveChangesAsync());
        Assert.Equal(providerA, (await LoadIgnoringIsolationAsync(item.Id))?.ProviderId);
    }

    [Theory]
    [InlineData(EntityState.Modified)]
    [InlineData(EntityState.Deleted)]
    public async Task Detached_stub_with_a_foreign_Id_changes_no_row(EntityState change)
    {
        // The stub claims the current Provider, so the guard (which checks the original ProviderId) passes it; the
        // ProviderId concurrency token makes the UPDATE/DELETE match no row instead of B's.
        var providerA = Guid.NewGuid();
        var itemB = await SeedAsync(Guid.NewGuid());
        var stub = TestItem.Create("overwritten", providerA, id: itemB.Id);

        await using (var asA = await IsolationTestDbContext.CreateAsync(providerA))
        {
            if (change == EntityState.Deleted)
            {
                asA.TestItems.Remove(stub);
            }
            else
            {
                asA.TestItems.Update(stub);
            }

            await Assert.ThrowsAsync<DbUpdateConcurrencyException>(() => asA.SaveChangesAsync());
        }

        var stored = await LoadIgnoringIsolationAsync(itemB.Id);
        Assert.NotNull(stored);
        Assert.Equal(itemB.Name, stored.Name);
        Assert.Equal(itemB.ProviderId, stored.ProviderId);
    }

    // Bulk writes: queries, so filtered

    [Fact]
    public async Task ExecuteDelete_deletes_only_the_current_Providers_rows()
    {
        var (providerA, providerB) = (Guid.NewGuid(), Guid.NewGuid());
        var itemA = await SeedAsync(providerA);
        var itemB = await SeedAsync(providerB);

        await using (var anonymous = await IsolationTestDbContext.CreateAsync(currentProviderId: null))
        {
            Assert.Equal(0, await anonymous.TestItems.ExecuteDeleteAsync());
        }

        await using (var asA = await IsolationTestDbContext.CreateAsync(providerA))
        {
            // No Where: the filter alone keeps every other Provider's rows.
            Assert.Equal(1, await asA.TestItems.ExecuteDeleteAsync());
        }

        Assert.Null(await LoadIgnoringIsolationAsync(itemA.Id));
        Assert.NotNull(await LoadIgnoringIsolationAsync(itemB.Id));
    }

    [Fact]
    public async Task ExecuteUpdate_updates_only_the_current_Providers_rows()
    {
        var (providerA, providerB) = (Guid.NewGuid(), Guid.NewGuid());
        var itemA = await SeedAsync(providerA);
        var itemB = await SeedAsync(providerB);

        await using (var anonymous = await IsolationTestDbContext.CreateAsync(currentProviderId: null))
        {
            Assert.Equal(0, await anonymous.TestItems.ExecuteUpdateAsync(s => s.SetProperty(i => i.Name, "anonymous")));
        }

        await using (var asA = await IsolationTestDbContext.CreateAsync(providerA))
        {
            Assert.Equal(1, await asA.TestItems.ExecuteUpdateAsync(s => s.SetProperty(i => i.Name, "updated")));
        }

        Assert.Equal("updated", (await LoadIgnoringIsolationAsync(itemA.Id))?.Name);
        Assert.Equal(itemB.Name, (await LoadIgnoringIsolationAsync(itemB.Id))?.Name);
    }

    private static void Change(IsolationTestDbContext dbContext, TestItem item, EntityState change)
    {
        if (change == EntityState.Deleted)
        {
            dbContext.TestItems.Remove(item);
        }
        else
        {
            item.Name = "changed";
        }
    }

    /// <summary>One new row saved by <paramref name="providerId"/>.</summary>
    private static async Task<TestItem> SeedAsync(Guid providerId)
    {
        var item = TestItem.Create($"item-{Guid.NewGuid():N}");

        await using var dbContext = await IsolationTestDbContext.CreateAsync(providerId);
        dbContext.TestItems.Add(item);
        await dbContext.SaveChangesAsync();

        return item;
    }

    /// <summary>The row as stored, read through the named opt-out with no current Provider.</summary>
    private static async Task<TestItem?> LoadIgnoringIsolationAsync(Guid id)
    {
        await using var dbContext = await IsolationTestDbContext.CreateAsync(currentProviderId: null);
        return await dbContext.TestItems
            .IgnoreQueryFilters([AppDbContext.ProviderIsolationFilter])
            .AsNoTracking()
            .SingleOrDefaultAsync(i => i.Id == id);
    }
}