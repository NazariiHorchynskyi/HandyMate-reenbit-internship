using System.Data.SqlTypes;

using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;

using ServiceProvider.Application.Customers.ListCustomers;
using ServiceProvider.Application.Providers;
using ServiceProvider.Domain.Customers;
using ServiceProvider.Domain.Providers;
using ServiceProvider.Infrastructure.Identity;
using ServiceProvider.Infrastructure.Persistence;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Infrastructure.Tests.Persistence;

/// <summary>
/// <see cref="CustomerListReader"/> on the test SQL Server container (<see cref="SqlServerTestDatabase"/>), Design Note
/// 2.2-T2: the order, the row content and the isolation between Providers; and Design Note 2.3-T5: the active and the
/// archived lists and the archived count.
/// </summary>
/// <remarks>Every test seeds Providers of its own, so tests share the database.</remarks>
public sealed class CustomerListReaderTests
{
    private static readonly DateTimeOffset UtcNow = new(2026, 11, 17, 12, 0, 0, TimeSpan.Zero);

    [Fact]
    public async Task Rows_are_ordered_by_name_ignoring_case_and_equal_names_by_id()
    {
        var provider = await SeedProviderAsync();
        var bob = await SaveNewAsync(provider.Id, "bob");
        var anna = await SaveNewAsync(provider.Id, "Anna");
        var firstDana = await SaveNewAsync(provider.Id, "Dana");
        var carl = await SaveNewAsync(provider.Id, "Carl");
        var secondDana = await SaveNewAsync(provider.Id, "Dana");

        var rows = await ListAsync(provider.Id);

        // SQL Server orders uniqueidentifier values its own way; SqlGuid compares them the same way.
        Guid[] danas = [.. new[] { firstDana.Id, secondDana.Id }.OrderBy(id => new SqlGuid(id))];
        Assert.Equal([anna.Id, bob.Id, carl.Id, danas[0], danas[1]], rows.Select(row => row.Id));
        Assert.Equal(["Anna", "bob", "Carl", "Dana", "Dana"], rows.Select(row => row.Name));
    }

    [Fact]
    public async Task A_row_has_the_email_the_phones_in_saved_order_and_the_first_Address_or_none()
    {
        var provider = await SeedProviderAsync();
        var full = await SaveNewAsync(
            provider.Id,
            "Anna",
            email: "Anna.R@Example.com",
            phones: ["5559998888", "5552345678"],
            addresses:
            [
                new CustomerAddressInput("7 Oak Ave", CustomerAddressLabel.Rental),
                new CustomerAddressInput("12 Main St", CustomerAddressLabel.Home),
            ]);
        var empty = await SaveNewAsync(provider.Id, "Bob", email: "bob@example.com", phones: [], addresses: []);

        var rows = await ListAsync(provider.Id);

        Assert.Equal(2, rows.Count);
        Assert.Equal(full.Id, rows[0].Id);
        Assert.Equal("Anna.R@Example.com", rows[0].Email);
        Assert.Equal(["5559998888", "5552345678"], rows[0].Phones);
        Assert.Equal("7 Oak Ave", rows[0].FirstAddress);
        Assert.Equal(empty.Id, rows[1].Id);
        Assert.Equal("bob@example.com", rows[1].Email);
        Assert.Empty(rows[1].Phones);
        Assert.Null(rows[1].FirstAddress);
    }

    [Fact]
    public async Task A_reordered_list_is_read_in_the_new_order()
    {
        var provider = await SeedProviderAsync();
        var customer = await SaveNewAsync(
            provider.Id,
            "Anna",
            phones: ["5552345678", "5553456789"],
            addresses:
            [
                new CustomerAddressInput("12 Main St", CustomerAddressLabel.Home),
                new CustomerAddressInput("7 Oak Ave", CustomerAddressLabel.Rental),
            ]);
        await using (var dbContext = await CreateContextAsync(provider.Id))
        {
            var repository = new CustomerRepository(dbContext);
            var loaded = (await repository.FindAsync(customer.Id, CancellationToken.None))!;
            loaded.Update(
                loaded.Name,
                loaded.Email,
                ["5553456789", "5552345678"],
                [
                    new CustomerAddressInput("7 Oak Ave", CustomerAddressLabel.Rental),
                    new CustomerAddressInput("12 Main St", CustomerAddressLabel.Home),
                ],
                null,
                null,
                null);
            Assert.True(await repository.SaveChangesAsync(CancellationToken.None));
        }

        var row = Assert.Single(await ListAsync(provider.Id));

        Assert.Equal(["5553456789", "5552345678"], row.Phones);
        Assert.Equal("7 Oak Ave", row.FirstAddress);
    }

    [Fact]
    public async Task A_Provider_with_no_Customers_gets_an_empty_list()
    {
        var provider = await SeedProviderAsync();

        Assert.Empty(await ListAsync(provider.Id));
    }

    [Fact]
    public async Task Each_Provider_sees_only_its_own_Customers_even_with_the_same_name_and_phone()
    {
        var providerA = await SeedProviderAsync();
        var providerB = await SeedProviderAsync();
        var customerOfA = await SaveNewAsync(providerA.Id, "Linda Carter");
        var customerOfB = await SaveNewAsync(providerB.Id, "Linda Carter");

        Assert.Equal(customerOfA.Id, Assert.Single(await ListAsync(providerA.Id)).Id);
        Assert.Equal(customerOfB.Id, Assert.Single(await ListAsync(providerB.Id)).Id);
    }

    [Theory]
    [InlineData(false, "[ArchivedAt] IS NULL")]
    [InlineData(true, "[ArchivedAt] IS NOT NULL")]
    public async Task The_queries_select_the_email_but_never_the_On_site_contact_or_the_private_notes(bool archived, string condition)
    {
        var provider = await SeedProviderAsync();
        var customer = await SaveNewAsync(provider.Id, "Zorvan Pellicott");
        if (archived)
        {
            await SetArchivedAsync(customer, archived: true);
        }

        var commands = new List<string>();
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseSqlServer(await SqlServerTestDatabase.GetConnectionStringAsync())
            .LogTo(commands.Add, [RelationalEventId.CommandExecuting])
            .Options;
        await using var dbContext = new AppDbContext(options, new FixedCurrentProvider(provider.Id));

        Assert.Single((await new CustomerListReader(dbContext).ListAsync(archived, CancellationToken.None)).Items);

        var sql = string.Join(Environment.NewLine, commands);
        Assert.Contains("[Name]", sql, StringComparison.Ordinal);
        Assert.Contains("[Email]", sql, StringComparison.Ordinal);
        Assert.Contains(condition, sql, StringComparison.Ordinal);

        // The active list counts the archived Customers in a second query; the archived list counts its own rows.
        Assert.Equal(!archived, sql.Contains("COUNT(*)", StringComparison.Ordinal));
        Assert.DoesNotContain("[OnSiteContact", sql, StringComparison.Ordinal);
        Assert.DoesNotContain("[PrivateNotes]", sql, StringComparison.Ordinal);
    }

    [Fact]
    public async Task The_default_list_has_active_Customers_only_and_the_archived_list_archived_ones_only_both_A_to_Z_with_the_same_count()
    {
        var provider = await SeedProviderAsync();
        var bob = await SaveNewAsync(provider.Id, "bob");
        var anna = await SaveNewAsync(provider.Id, "Anna");
        var dana = await SaveNewAsync(provider.Id, "Dana", email: "dana@example.com");
        var carl = await SaveNewAsync(provider.Id, "Carl", email: "carl@example.com");
        await SetArchivedAsync(dana, archived: true);
        await SetArchivedAsync(carl, archived: true);

        var active = await ReadAsync(provider.Id, archived: false);
        var archived = await ReadAsync(provider.Id, archived: true);

        Assert.Equal([anna.Id, bob.Id], active.Items.Select(row => row.Id));
        Assert.Equal([carl.Id, dana.Id], archived.Items.Select(row => row.Id));
        Assert.Equal(["carl@example.com", "dana@example.com"], archived.Items.Select(row => row.Email));
        Assert.Equal(2, active.ArchivedCount);
        Assert.Equal(2, archived.ArchivedCount);
    }

    [Fact]
    public async Task With_nothing_archived_the_count_is_0_and_the_archived_list_is_empty()
    {
        var provider = await SeedProviderAsync();
        var anna = await SaveNewAsync(provider.Id, "Anna");

        var active = await ReadAsync(provider.Id, archived: false);
        var archived = await ReadAsync(provider.Id, archived: true);

        Assert.Equal(anna.Id, Assert.Single(active.Items).Id);
        Assert.Equal(0, active.ArchivedCount);
        Assert.Empty(archived.Items);
        Assert.Equal(0, archived.ArchivedCount);
    }

    [Fact]
    public async Task With_every_Customer_archived_the_default_list_is_empty_and_the_count_is_not()
    {
        var provider = await SeedProviderAsync();
        var anna = await SaveNewAsync(provider.Id, "Anna");
        await SetArchivedAsync(anna, archived: true);

        var active = await ReadAsync(provider.Id, archived: false);

        Assert.Empty(active.Items);
        Assert.Equal(1, active.ArchivedCount);
    }

    [Fact]
    public async Task Archive_and_restore_move_a_Customer_between_the_lists()
    {
        var provider = await SeedProviderAsync();
        var anna = await SaveNewAsync(provider.Id, "Anna");
        var bob = await SaveNewAsync(provider.Id, "Bob");

        await SetArchivedAsync(bob, archived: true);
        Assert.Equal(anna.Id, Assert.Single(await ListAsync(provider.Id)).Id);
        Assert.Equal(bob.Id, Assert.Single((await ReadAsync(provider.Id, archived: true)).Items).Id);

        await SetArchivedAsync(bob, archived: false);
        var active = await ReadAsync(provider.Id, archived: false);
        Assert.Equal([anna.Id, bob.Id], active.Items.Select(row => row.Id));
        Assert.Equal(0, active.ArchivedCount);
        Assert.Empty((await ReadAsync(provider.Id, archived: true)).Items);
    }

    [Fact]
    public async Task Another_Providers_archived_Customers_are_never_listed_or_counted()
    {
        var providerA = await SeedProviderAsync();
        var providerB = await SeedProviderAsync();
        var archivedOfA = await SaveNewAsync(providerA.Id, "Anna");
        var archivedOfB = await SaveNewAsync(providerB.Id, "Anna");
        var secondArchivedOfB = await SaveNewAsync(providerB.Id, "Bob");
        await SetArchivedAsync(archivedOfA, archived: true);
        await SetArchivedAsync(archivedOfB, archived: true);
        await SetArchivedAsync(secondArchivedOfB, archived: true);

        var archivedA = await ReadAsync(providerA.Id, archived: true);
        var activeA = await ReadAsync(providerA.Id, archived: false);

        Assert.Equal(archivedOfA.Id, Assert.Single(archivedA.Items).Id);
        Assert.Equal(1, archivedA.ArchivedCount);
        Assert.Empty(activeA.Items);
        Assert.Equal(1, activeA.ArchivedCount);
        Assert.Equal(2, (await ReadAsync(providerB.Id, archived: false)).ArchivedCount);
    }

    [Fact]
    public async Task Nobody_signed_in_gets_an_empty_list()
    {
        var provider = await SeedProviderAsync();
        await SaveNewAsync(provider.Id, "Zorvan Pellicott");
        await SetArchivedAsync(await SaveNewAsync(provider.Id, "Anna"), archived: true);

        Assert.Empty(await ListAsync(currentProviderId: null));
        var archived = await ReadAsync(currentProviderId: null, archived: true);
        Assert.Empty(archived.Items);
        Assert.Equal(0, archived.ArchivedCount);
    }

    /// <summary>The active rows only, as the Customers tab reads them.</summary>
    private static async Task<IReadOnlyList<CustomerListItem>> ListAsync(Guid? currentProviderId) =>
        (await ReadAsync(currentProviderId, archived: false)).Items;

    private static async Task<CustomerList> ReadAsync(Guid? currentProviderId, bool archived)
    {
        await using var dbContext = await CreateContextAsync(currentProviderId);
        return await new CustomerListReader(dbContext).ListAsync(archived, CancellationToken.None);
    }

    /// <summary>Archives (or restores) a saved Customer through the repository, as the archive endpoints do.</summary>
    private static async Task SetArchivedAsync(Customer customer, bool archived)
    {
        await using var dbContext = await CreateContextAsync(customer.ProviderId);
        var repository = new CustomerRepository(dbContext);
        var loaded = Assert.IsType<Customer>(await repository.FindAsync(customer.Id, CancellationToken.None));
        Assert.True(archived ? loaded.Archive(UtcNow) : loaded.Restore());
        Assert.True(await repository.SaveChangesAsync(CancellationToken.None));
    }

    private static async Task<Customer> SaveNewAsync(
        Guid providerId,
        string name,
        IReadOnlyList<string>? phones = null,
        IReadOnlyList<CustomerAddressInput>? addresses = null,
        string email = "customer@example.com")
    {
        var customer = Customer.Create(
            providerId,
            UtcNow,
            name,
            email,
            phones ?? ["5552345678"],
            addresses ?? [new CustomerAddressInput("12 Main St", CustomerAddressLabel.Home)],
            "Mike",
            "5554567890",
            "Dog in yard");
        await using var dbContext = await CreateContextAsync(providerId);
        var repository = new CustomerRepository(dbContext);
        repository.Add(customer);
        Assert.True(await repository.SaveChangesAsync(CancellationToken.None));
        return customer;
    }

    private static async Task<AppDbContext> CreateContextAsync(Guid? currentProviderId)
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseSqlServer(await SqlServerTestDatabase.GetConnectionStringAsync())
            .Options;
        ICurrentProvider currentProvider = currentProviderId is { } id ? new FixedCurrentProvider(id) : NoCurrentProvider.Instance;
        return new AppDbContext(options, currentProvider);
    }

    /// <summary>A new user with a Provider. The database is shared, so the rows are unique to the test.</summary>
    private static async Task<Provider> SeedProviderAsync()
    {
        await using var dbContext = await CreateContextAsync(currentProviderId: null);
        var email = $"customer-list.{Guid.NewGuid():N}@example.com";
        var user = new ApplicationUser
        {
            UserName = email,
            NormalizedUserName = email.ToUpperInvariant(),
            Email = email,
            NormalizedEmail = email.ToUpperInvariant(),
        };
        var provider = Provider.Create(user.Id, DateTimeOffset.UtcNow, "America/Chicago");
        dbContext.Users.Add(user);
        dbContext.Providers.Add(provider);
        await dbContext.SaveChangesAsync();
        return provider;
    }

    private sealed record FixedCurrentProvider(Guid? ProviderId) : ICurrentProvider;
}