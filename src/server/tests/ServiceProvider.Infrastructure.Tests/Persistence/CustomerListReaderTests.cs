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
/// 2.2-T2: the order, the row content and the isolation between Providers.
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
    public async Task A_row_has_the_phones_in_saved_order_and_the_first_Address_or_none()
    {
        var provider = await SeedProviderAsync();
        var full = await SaveNewAsync(
            provider.Id,
            "Anna",
            phones: ["5559998888", "5552345678"],
            addresses:
            [
                new CustomerAddressInput("7 Oak Ave", CustomerAddressLabel.Rental),
                new CustomerAddressInput("12 Main St", CustomerAddressLabel.Home),
            ]);
        var empty = await SaveNewAsync(provider.Id, "Bob", phones: [], addresses: []);

        var rows = await ListAsync(provider.Id);

        Assert.Equal(2, rows.Count);
        Assert.Equal(full.Id, rows[0].Id);
        Assert.Equal(["5559998888", "5552345678"], rows[0].Phones);
        Assert.Equal("7 Oak Ave", rows[0].FirstAddress);
        Assert.Equal(empty.Id, rows[1].Id);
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

    [Fact]
    public async Task The_query_never_selects_the_email_the_On_site_contact_or_the_private_notes()
    {
        var provider = await SeedProviderAsync();
        await SaveNewAsync(provider.Id, "Linda Carter");
        var commands = new List<string>();
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseSqlServer(await SqlServerTestDatabase.GetConnectionStringAsync())
            .LogTo(commands.Add, [RelationalEventId.CommandExecuting])
            .Options;
        await using var dbContext = new AppDbContext(options, new FixedCurrentProvider(provider.Id));

        Assert.Single(await new CustomerListReader(dbContext).ListAsync(CancellationToken.None));

        var sql = string.Join(Environment.NewLine, commands);
        Assert.Contains("[Name]", sql, StringComparison.Ordinal);
        Assert.DoesNotContain("[Email]", sql, StringComparison.Ordinal);
        Assert.DoesNotContain("[OnSiteContact", sql, StringComparison.Ordinal);
        Assert.DoesNotContain("[PrivateNotes]", sql, StringComparison.Ordinal);
    }

    [Fact]
    public async Task Nobody_signed_in_gets_an_empty_list()
    {
        var provider = await SeedProviderAsync();
        await SaveNewAsync(provider.Id, "Linda Carter");

        Assert.Empty(await ListAsync(currentProviderId: null));
    }

    private static async Task<IReadOnlyList<CustomerListItem>> ListAsync(Guid? currentProviderId)
    {
        await using var dbContext = await CreateContextAsync(currentProviderId);
        return await new CustomerListReader(dbContext).ListAsync(CancellationToken.None);
    }

    private static async Task<Customer> SaveNewAsync(
        Guid providerId,
        string name,
        IReadOnlyList<string>? phones = null,
        IReadOnlyList<CustomerAddressInput>? addresses = null)
    {
        var customer = Customer.Create(
            providerId,
            UtcNow,
            name,
            "customer@example.com",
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