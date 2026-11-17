using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

using ServiceProvider.Application.Customers;
using ServiceProvider.Application.Customers.GetCustomer;
using ServiceProvider.Application.Providers;
using ServiceProvider.Domain.Customers;
using ServiceProvider.Domain.Providers;
using ServiceProvider.Infrastructure.Identity;
using ServiceProvider.Infrastructure.Persistence;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Infrastructure.Tests.Persistence;

/// <summary>
/// <see cref="CustomerRepository"/>, <see cref="CustomerReader"/> and the isolation between Providers on the first real
/// Provider-owned entity, on the test SQL Server container (<see cref="SqlServerTestDatabase"/>), Design Note 2.1-T2.
/// </summary>
/// <remarks>Every test seeds Providers of its own, so tests share the database.</remarks>
public sealed class CustomerRepositoryTests
{
    private static readonly DateTimeOffset UtcNow = new(2026, 11, 16, 12, 0, 0, TimeSpan.Zero);

    // Saving and reading

    [Fact]
    public async Task An_added_Customer_is_saved_with_its_rows_in_order_and_the_reader_returns_the_whole_card()
    {
        var provider = await SeedProviderAsync();
        var customer = NewCustomer(
            provider.Id,
            phones: ["5552345678", "5553456789"],
            addresses:
            [
                new CustomerAddressInput("12 Main St, Apt #4", CustomerAddressLabel.Home),
                new CustomerAddressInput("5 Lake Rd", CustomerAddressLabel.Other, "Lake house"),
            ]);

        await using (var dbContext = await CreateContextAsync(provider.Id))
        {
            var repository = new CustomerRepository(dbContext);
            repository.Add(customer);
            Assert.True(await repository.SaveChangesAsync(CancellationToken.None));
        }

        Assert.Equal([(0, "5552345678"), (1, "5553456789")], await ReadPhoneRowsAsync(customer.Id));
        Assert.Equal(
            [(0, "12 Main St, Apt #4", "Home", null), (1, "5 Lake Rd", "Other", "Lake house")],
            await ReadAddressRowsAsync(customer.Id));

        await using var check = await CreateContextAsync(provider.Id);
        var card = (await new CustomerReader(check).FindAsync(customer.Id, CancellationToken.None))!;
        Assert.Equal(customer.Id, card.Id);
        Assert.Equal("Linda Carter", card.Name);
        Assert.Equal("linda@example.com", card.Email);
        Assert.Equal(["5552345678", "5553456789"], card.Phones);
        Assert.Equal(
            [
                new CustomerAddressDetails("12 Main St, Apt #4", CustomerAddressLabel.Home, null),
                new CustomerAddressDetails("5 Lake Rd", CustomerAddressLabel.Other, "Lake house"),
            ],
            card.Addresses);
        Assert.Equal("Mike", card.OnSiteContactName);
        Assert.Equal("5554567890", card.OnSiteContactPhone);
        Assert.Equal("Dog in yard", card.PrivateNotes);
        Assert.Equal(0, card.Version);
    }

    [Fact]
    public async Task An_edit_replaces_the_lists_in_the_new_order_and_a_shorter_list_deletes_the_extra_rows()
    {
        var provider = await SeedProviderAsync();
        var customer = await SaveNewAsync(provider.Id, phones: ["5552345678", "5553456789", "5554567890"]);

        await using (var dbContext = await CreateContextAsync(provider.Id))
        {
            var repository = new CustomerRepository(dbContext);
            var loaded = (await repository.FindAsync(customer.Id, CancellationToken.None))!;
            loaded.Update(
                "Linda Carter",
                "linda@example.com",
                ["5554567890", "5552345678"],
                [new CustomerAddressInput("7 Oak Ave", CustomerAddressLabel.Rental)],
                null,
                null,
                null);
            Assert.True(await repository.SaveChangesAsync(CancellationToken.None));
        }

        Assert.Equal([(0, "5554567890"), (1, "5552345678")], await ReadPhoneRowsAsync(customer.Id));
        Assert.Equal([(0, "7 Oak Ave", "Rental", null)], await ReadAddressRowsAsync(customer.Id));
        await using var check = await CreateContextAsync(provider.Id);
        var card = (await new CustomerReader(check).FindAsync(customer.Id, CancellationToken.None))!;
        Assert.Null(card.OnSiteContactName);
        Assert.Null(card.OnSiteContactPhone);
        Assert.Null(card.PrivateNotes);
        Assert.Equal(1, card.Version);
    }

    // The edit-conflict version

    [Fact]
    public async Task A_save_after_another_save_of_existing_rows_returns_false()
    {
        var provider = await SeedProviderAsync();
        var customer = await SaveNewAsync(provider.Id, phones: ["5552345678"]);
        await using var first = await CreateContextAsync(provider.Id);
        await using var second = await CreateContextAsync(provider.Id);
        var firstRepository = new CustomerRepository(first);
        var secondRepository = new CustomerRepository(second);
        var firstCopy = (await firstRepository.FindAsync(customer.Id, CancellationToken.None))!;
        var secondCopy = (await secondRepository.FindAsync(customer.Id, CancellationToken.None))!;

        Rename(firstCopy, "First", ["5553456789"]);
        Assert.True(await firstRepository.SaveChangesAsync(CancellationToken.None));
        Rename(secondCopy, "Second", ["5554567890"]);
        Assert.False(await secondRepository.SaveChangesAsync(CancellationToken.None));

        Assert.Equal([(0, "5553456789")], await ReadPhoneRowsAsync(customer.Id));
        var reloaded = (await secondRepository.FindAsync(customer.Id, CancellationToken.None))!;
        Assert.Equal("First", reloaded.Name);
        Assert.Equal(1, reloaded.Version);
    }

    [Fact]
    public async Task A_save_that_adds_the_same_new_row_after_another_save_returns_false_and_saves_nothing()
    {
        // Both add the first phone: the second INSERT of (CustomerId, 0) can fail before its Customer UPDATE runs.
        var provider = await SeedProviderAsync();
        var customer = await SaveNewAsync(provider.Id, phones: []);
        await using var first = await CreateContextAsync(provider.Id);
        await using var second = await CreateContextAsync(provider.Id);
        var firstRepository = new CustomerRepository(first);
        var secondRepository = new CustomerRepository(second);
        var firstCopy = (await firstRepository.FindAsync(customer.Id, CancellationToken.None))!;
        var secondCopy = (await secondRepository.FindAsync(customer.Id, CancellationToken.None))!;

        Rename(firstCopy, "First", ["5552345678"]);
        Assert.True(await firstRepository.SaveChangesAsync(CancellationToken.None));
        Rename(secondCopy, "Second", ["5553456789", "5554567890"]);
        Assert.False(await secondRepository.SaveChangesAsync(CancellationToken.None));

        Assert.Equal([(0, "5552345678")], await ReadPhoneRowsAsync(customer.Id));
        var reloaded = (await secondRepository.FindAsync(customer.Id, CancellationToken.None))!;
        Assert.NotSame(secondCopy, reloaded);
        Assert.Equal("First", reloaded.Name);
    }

    [Fact]
    public async Task A_database_error_that_is_not_a_conflict_is_thrown_and_saves_nothing()
    {
        var provider = await SeedProviderAsync();
        var customer = await SaveNewAsync(provider.Id, phones: ["5552345678"]);

        await using (var dbContext = await CreateContextAsync(provider.Id))
        {
            var repository = new CustomerRepository(dbContext);
            var loaded = (await repository.FindAsync(customer.Id, CancellationToken.None))!;
            Rename(loaded, "Other", ["5553456789"]);
            // Longer than the varchar(10) column: the database refuses it, while the stored Version is unchanged.
            dbContext.Entry(loaded.Phones[0]).Property(phone => phone.Number).CurrentValue = "55534567890";

            await Assert.ThrowsAsync<DbUpdateException>(() => repository.SaveChangesAsync(CancellationToken.None));
        }

        Assert.Equal([(0, "5552345678")], await ReadPhoneRowsAsync(customer.Id));
    }

    // The duplicate phone check (2.1-T3)

    [Fact]
    public async Task A_number_of_another_Customer_of_the_Provider_is_found_by_its_10_digits()
    {
        var provider = await SeedProviderAsync();
        var other = await SaveNewAsync(provider.Id, phones: ["5559998888", "5553456789"], name: "Ana Ruiz");
        await SaveNewAsync(provider.Id, phones: ["5552223333"], name: "Someone Else");

        await using var dbContext = await CreateContextAsync(provider.Id);
        var found = await new CustomerRepository(dbContext)
            .FindOtherWithPhoneAsync(["5552345678", "5553456789"], null, CancellationToken.None);

        Assert.Equal(new DuplicateCustomer(other.Id, "Ana Ruiz"), found);
    }

    [Fact]
    public async Task No_match_and_no_numbers_find_nobody()
    {
        var provider = await SeedProviderAsync();
        await SaveNewAsync(provider.Id, phones: ["5559998888"]);

        await using var dbContext = await CreateContextAsync(provider.Id);
        var repository = new CustomerRepository(dbContext);

        Assert.Null(await repository.FindOtherWithPhoneAsync(["5552345678"], null, CancellationToken.None));
        Assert.Null(await repository.FindOtherWithPhoneAsync([], null, CancellationToken.None));
    }

    [Fact]
    public async Task The_edited_Customers_own_numbers_never_match()
    {
        var provider = await SeedProviderAsync();
        var own = await SaveNewAsync(provider.Id, phones: ["5552345678"]);
        var other = await SaveNewAsync(provider.Id, phones: ["5553456789"], name: "Ana Ruiz");

        await using var dbContext = await CreateContextAsync(provider.Id);
        var repository = new CustomerRepository(dbContext);

        Assert.Null(await repository.FindOtherWithPhoneAsync(["5552345678"], own.Id, CancellationToken.None));
        Assert.Equal(
            other.Id,
            (await repository.FindOtherWithPhoneAsync(["5552345678", "5553456789"], own.Id, CancellationToken.None))!.Id);
    }

    [Fact]
    public async Task Another_Providers_number_does_not_match()
    {
        var providerA = await SeedProviderAsync();
        var providerB = await SeedProviderAsync();
        await SaveNewAsync(providerB.Id, phones: ["5552345678"]);

        await using var asA = await CreateContextAsync(providerA.Id);

        Assert.Null(await new CustomerRepository(asA).FindOtherWithPhoneAsync(["5552345678"], null, CancellationToken.None));
    }

    [Fact]
    public async Task The_On_site_phone_is_not_a_number_of_the_Customer()
    {
        var provider = await SeedProviderAsync();

        // NewCustomer gives the On-site contact 5554567890; it is not among the Customer's phones.
        await SaveNewAsync(provider.Id, phones: ["5552345678"]);

        await using var dbContext = await CreateContextAsync(provider.Id);

        Assert.Null(await new CustomerRepository(dbContext).FindOtherWithPhoneAsync(["5554567890"], null, CancellationToken.None));
    }

    [Fact]
    public async Task With_several_matches_the_earliest_number_of_the_request_wins_then_the_name()
    {
        var provider = await SeedProviderAsync();
        var first = await SaveNewAsync(provider.Id, phones: ["5552345678"], name: "Zed Zane");
        var second = await SaveNewAsync(provider.Id, phones: ["5553456789"], name: "Abe Adams");
        var tie = await SaveNewAsync(provider.Id, phones: ["5553456789"], name: "Abe Adams");

        await using var dbContext = await CreateContextAsync(provider.Id);
        var repository = new CustomerRepository(dbContext);

        // The request order decides before the name: Zed has the first number.
        Assert.Equal(first.Id, (await repository.FindOtherWithPhoneAsync(["5552345678", "5553456789"], null, CancellationToken.None))!.Id);

        // The same name: the lower id wins, so the answer is stable.
        var lowest = new[] { second.Id, tie.Id }.Min();
        Assert.Equal(lowest, (await repository.FindOtherWithPhoneAsync(["5553456789"], null, CancellationToken.None))!.Id);
    }

    // Isolation between Providers

    [Fact]
    public async Task Another_Providers_Customer_is_found_by_neither_the_repository_nor_the_reader()
    {
        var providerA = await SeedProviderAsync();
        var providerB = await SeedProviderAsync();
        var customerOfA = await SaveNewAsync(providerA.Id);
        var customerOfB = await SaveNewAsync(providerB.Id);

        await using var asA = await CreateContextAsync(providerA.Id);

        Assert.NotNull(await new CustomerRepository(asA).FindAsync(customerOfA.Id, CancellationToken.None));
        Assert.Null(await new CustomerRepository(asA).FindAsync(customerOfB.Id, CancellationToken.None));
        Assert.Null(await new CustomerReader(asA).FindAsync(customerOfB.Id, CancellationToken.None));
        Assert.Null(await new CustomerReader(asA).FindAsync(Guid.NewGuid(), CancellationToken.None));

        // No Where: the filter alone limits the whole (shared) table to A's Customers.
        Assert.DoesNotContain(customerOfB.Id, await asA.Customers.Select(c => c.Id).ToListAsync());
    }

    [Fact]
    public async Task Nobody_signed_in_finds_no_Customer_and_cannot_add_one()
    {
        var provider = await SeedProviderAsync();
        var customer = await SaveNewAsync(provider.Id);

        await using var anonymous = await CreateContextAsync(currentProviderId: null);

        Assert.Null(await new CustomerReader(anonymous).FindAsync(customer.Id, CancellationToken.None));
        anonymous.Customers.Add(NewCustomer(provider.Id));
        await Assert.ThrowsAsync<InvalidOperationException>(() => anonymous.SaveChangesAsync());
    }

    [Fact]
    public async Task A_Customer_for_another_Provider_cannot_be_added()
    {
        var providerA = await SeedProviderAsync();
        var providerB = await SeedProviderAsync();
        var forB = NewCustomer(providerB.Id);

        await using (var asA = await CreateContextAsync(providerA.Id))
        {
            var repository = new CustomerRepository(asA);
            repository.Add(forB);
            await Assert.ThrowsAsync<InvalidOperationException>(() => repository.SaveChangesAsync(CancellationToken.None));
        }

        Assert.Null(await LoadIgnoringIsolationAsync(forB.Id));
    }

    [Fact]
    public async Task Another_Providers_Customer_loaded_around_the_filter_cannot_be_changed()
    {
        var providerA = await SeedProviderAsync();
        var providerB = await SeedProviderAsync();
        var customerOfB = await SaveNewAsync(providerB.Id);

        await using (var asA = await CreateContextAsync(providerA.Id))
        {
            var loaded = await asA.Customers
                .IgnoreQueryFilters([AppDbContext.ProviderIsolationFilter])
                .SingleAsync(c => c.Id == customerOfB.Id);
            Rename(loaded, "Changed by A", []);

            await Assert.ThrowsAsync<InvalidOperationException>(() => asA.SaveChangesAsync());
        }

        Assert.Equal("Linda Carter", (await LoadIgnoringIsolationAsync(customerOfB.Id))!.Name);
    }

    [Fact]
    public async Task A_Customer_never_moves_to_another_Provider()
    {
        var providerA = await SeedProviderAsync();
        var providerB = await SeedProviderAsync();
        var customer = await SaveNewAsync(providerA.Id);

        await using (var asA = await CreateContextAsync(providerA.Id))
        {
            var loaded = (await new CustomerRepository(asA).FindAsync(customer.Id, CancellationToken.None))!;
            asA.Entry(loaded).Property(c => c.ProviderId).CurrentValue = providerB.Id;

            await Assert.ThrowsAsync<InvalidOperationException>(() => asA.SaveChangesAsync());
        }

        Assert.Equal(providerA.Id, (await LoadIgnoringIsolationAsync(customer.Id))!.ProviderId);
    }

    private static Customer NewCustomer(
        Guid providerId,
        IReadOnlyList<string>? phones = null,
        IReadOnlyList<CustomerAddressInput>? addresses = null,
        string name = "Linda Carter") =>
        Customer.Create(
            providerId,
            UtcNow,
            name,
            "linda@example.com",
            phones ?? ["5552345678"],
            addresses ?? [new CustomerAddressInput("12 Main St", CustomerAddressLabel.Home)],
            "Mike",
            "5554567890",
            "Dog in yard");

    private static async Task<Customer> SaveNewAsync(
        Guid providerId,
        IReadOnlyList<string>? phones = null,
        string name = "Linda Carter")
    {
        var customer = NewCustomer(providerId, phones, name: name);
        await using var dbContext = await CreateContextAsync(providerId);
        var repository = new CustomerRepository(dbContext);
        repository.Add(customer);
        Assert.True(await repository.SaveChangesAsync(CancellationToken.None));
        return customer;
    }

    private static void Rename(Customer customer, string name, IReadOnlyList<string> phones) =>
        customer.Update(name, customer.Email, phones, [], null, null, null);

    /// <summary>The Customer as stored, read without the isolation filter (no current Provider either).</summary>
    private static async Task<Customer?> LoadIgnoringIsolationAsync(Guid customerId)
    {
        await using var dbContext = await CreateContextAsync(currentProviderId: null);
        return await dbContext.Customers
            .IgnoreQueryFilters([AppDbContext.ProviderIsolationFilter])
            .AsNoTracking()
            .SingleOrDefaultAsync(c => c.Id == customerId);
    }

    private static async Task<List<(int Position, string Number)>> ReadPhoneRowsAsync(Guid customerId)
    {
        await using var connection = new SqlConnection(await SqlServerTestDatabase.GetConnectionStringAsync());
        await connection.OpenAsync();
        await using var command = new SqlCommand(
            "SELECT Position, Number FROM CustomerPhones WHERE CustomerId = @customerId ORDER BY Position",
            connection);
        command.Parameters.AddWithValue("@customerId", customerId);

        var rows = new List<(int, string)>();
        await using var reader = await command.ExecuteReaderAsync();
        while (await reader.ReadAsync())
        {
            rows.Add((reader.GetInt32(0), reader.GetString(1)));
        }

        return rows;
    }

    private static async Task<List<(int Position, string Text, string Label, string? OtherLabel)>> ReadAddressRowsAsync(Guid customerId)
    {
        await using var connection = new SqlConnection(await SqlServerTestDatabase.GetConnectionStringAsync());
        await connection.OpenAsync();
        await using var command = new SqlCommand(
            "SELECT Position, Text, Label, OtherLabel FROM CustomerAddresses WHERE CustomerId = @customerId ORDER BY Position",
            connection);
        command.Parameters.AddWithValue("@customerId", customerId);

        var rows = new List<(int, string, string, string?)>();
        await using var reader = await command.ExecuteReaderAsync();
        while (await reader.ReadAsync())
        {
            rows.Add((reader.GetInt32(0), reader.GetString(1), reader.GetString(2), reader.IsDBNull(3) ? null : reader.GetString(3)));
        }

        return rows;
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
        var email = $"customers.{Guid.NewGuid():N}@example.com";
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