using Microsoft.EntityFrameworkCore;

using ServiceProvider.Application.Customers.GetCustomer;
using ServiceProvider.Application.Providers;
using ServiceProvider.Domain.Customers;
using ServiceProvider.Domain.Jobs;
using ServiceProvider.Domain.Providers;
using ServiceProvider.Infrastructure.Identity;
using ServiceProvider.Infrastructure.Persistence;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Infrastructure.Tests.Persistence;

/// <summary>
/// Deleting a Customer who has no Jobs on SQL Server (Story 2.3, Design Note 2.3-T6): what goes and what stays, the Jobs that stop
/// it, <c>canBeDeleted</c> on the card, and the saves that race with the delete.
/// </summary>
public sealed class CustomerDeleteTests
{
    private const string Chicago = "America/Chicago";
    private static readonly DateOnly Day = new(2026, 12, 17);

    [Fact]
    public async Task The_delete_removes_the_Customer_with_phones_and_Addresses_and_touches_no_other_Customer_or_Provider()
    {
        var database = await SharedDatabaseAsync();
        var providerId = await SaveProviderAsync(database);
        var customerId = await SaveCustomerAsync(database, providerId);
        var otherId = await SaveCustomerAsync(database, providerId);
        var strangerId = await SaveCustomerAsync(database, await SaveProviderAsync(database));
        Assert.Equal((1, 2, 1), await CountRowsAsync(database, customerId));

        Assert.True(await DeleteAsync(database, providerId, customerId));

        Assert.Equal((0, 0, 0), await CountRowsAsync(database, customerId));
        Assert.Equal((1, 2, 1), await CountRowsAsync(database, otherId));
        Assert.Equal((1, 2, 1), await CountRowsAsync(database, strangerId));
    }

    [Theory]
    [InlineData(JobStatus.Active)]
    [InlineData(JobStatus.Completed)]
    [InlineData(JobStatus.Canceled)]
    public async Task A_Job_in_any_status_stops_the_delete_and_the_card_says_so(JobStatus status)
    {
        var database = await SharedDatabaseAsync();
        var providerId = await SaveProviderAsync(database);
        var customerId = await SaveCustomerAsync(database, providerId);
        await SaveJobAsync(database, providerId, customerId, status);

        Assert.False(await DeleteAsync(database, providerId, customerId));

        Assert.Equal((1, 2, 1), await CountRowsAsync(database, customerId));
        await using var dbContext = CreateContext(database, providerId);
        Assert.True(await new CustomerRepository(dbContext).HasJobsAsync(customerId, CancellationToken.None));
        Assert.False((await ReadAsync(database, providerId, customerId))!.CanBeDeleted);
    }

    [Fact]
    public async Task A_Customer_with_no_Jobs_can_be_deleted_and_another_Customers_Job_does_not_count()
    {
        var database = await SharedDatabaseAsync();
        var providerId = await SaveProviderAsync(database);
        var customerId = await SaveCustomerAsync(database, providerId);
        await SaveJobAsync(database, providerId, await SaveCustomerAsync(database, providerId));

        await using var dbContext = CreateContext(database, providerId);
        Assert.False(await new CustomerRepository(dbContext).HasJobsAsync(customerId, CancellationToken.None));
        Assert.True((await ReadAsync(database, providerId, customerId))!.CanBeDeleted);
        Assert.True(await DeleteAsync(database, providerId, customerId));
    }

    // An edit on another device does not stop the delete, as the version is not looked at; an archive does (BUG-046).
    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task An_edit_on_another_device_meanwhile_does_not_stop_the_delete_and_an_archive_does(bool archived)
    {
        var database = await SharedDatabaseAsync();
        var providerId = await SaveProviderAsync(database);
        var customerId = await SaveCustomerAsync(database, providerId);
        await using var dbContext = CreateContext(database, providerId);
        var repository = new CustomerRepository(dbContext);
        Assert.Equal(0, (await repository.FindAsync(customerId, CancellationToken.None))!.Version);
        await ChangeAsync(database, providerId, customerId, customer =>
        {
            if (archived)
            {
                customer.Archive(DateTimeOffset.UtcNow);
            }
            else
            {
                Rename(customer);
            }
        });
        var card = (await ReadAsync(database, providerId, customerId))!;
        Assert.Equal((1, !archived), (card.Version, card.CanBeDeleted));

        Assert.Equal(!archived, await repository.DeleteWithoutJobsAsync(customerId, CancellationToken.None));

        Assert.Equal(archived ? (1, 2, 1) : (0, 0, 0), await CountRowsAsync(database, customerId));
    }

    [Fact]
    public async Task Another_Providers_or_a_deleted_Customer_deletes_nothing()
    {
        var database = await SharedDatabaseAsync();
        var providerId = await SaveProviderAsync(database);
        var customerId = await SaveCustomerAsync(database, providerId);
        var strangerId = await SaveProviderAsync(database);

        Assert.False(await DeleteAsync(database, strangerId, customerId));
        Assert.Equal((1, 2, 1), await CountRowsAsync(database, customerId));

        Assert.True(await DeleteAsync(database, providerId, customerId));
        Assert.False(await DeleteAsync(database, providerId, customerId));
    }

    // Another device's new Job is written and not committed yet when the delete runs. With locking reads (the default here) the delete
    // waits and then sees the Job; with row versions (the default of Azure SQL, as on staging) it does not see it and breaks the key
    // FK_Jobs_Customers_CustomerId. Both are the same refusal.
    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task A_Job_added_during_the_delete_stops_it(bool rowVersions)
    {
        var database = rowVersions ? await RowVersionsDatabaseAsync() : await SharedDatabaseAsync();
        var providerId = await SaveProviderAsync(database);
        var customerId = await SaveCustomerAsync(database, providerId);
        await using var other = CreateContext(database, providerId);
        await using var transaction = await other.Database.BeginTransactionAsync();
        other.Jobs.Add(NewJob(providerId, customerId));
        await other.SaveChangesAsync();
        var session = await other.Database.SqlQuery<int>($"SELECT CAST(@@SPID AS int) AS [Value]").SingleAsync();

        var deleting = DeleteAsync(database, providerId, customerId);
        await WaitUntilBlockedByAsync(database, session, deleting);
        await transaction.CommitAsync();

        Assert.False(await deleting);
        Assert.Equal((1, 2, 1), await CountRowsAsync(database, customerId));
        Assert.True(await other.Jobs.AnyAsync(job => job.CustomerId == customerId));
    }

    // Another device's archive is written and not committed yet when the delete runs: the delete waits for the row and then sees
    // ArchivedAt, with locking reads and with row versions alike.
    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task An_archive_during_the_delete_stops_it(bool rowVersions)
    {
        var database = rowVersions ? await RowVersionsDatabaseAsync() : await SharedDatabaseAsync();
        var providerId = await SaveProviderAsync(database);
        var customerId = await SaveCustomerAsync(database, providerId);
        await using var other = CreateContext(database, providerId);
        await using var transaction = await other.Database.BeginTransactionAsync();
        var repository = new CustomerRepository(other);
        (await repository.FindAsync(customerId, CancellationToken.None))!.Archive(DateTimeOffset.UtcNow);
        Assert.True(await repository.SaveChangesAsync(CancellationToken.None));
        var session = await other.Database.SqlQuery<int>($"SELECT CAST(@@SPID AS int) AS [Value]").SingleAsync();

        var deleting = DeleteAsync(database, providerId, customerId);
        await WaitUntilBlockedByAsync(database, session, deleting);
        await transaction.CommitAsync();

        Assert.False(await deleting);
        Assert.Equal((1, 2, 1), await CountRowsAsync(database, customerId));
    }

    [Fact]
    public async Task A_new_Job_of_a_Customer_deleted_before_the_save_is_a_lost_save()
    {
        var database = await SharedDatabaseAsync();
        var providerId = await SaveProviderAsync(database);
        var customerId = await SaveCustomerAsync(database, providerId);
        await using var dbContext = CreateContext(database, providerId);
        var repository = new JobRepository(dbContext);
        repository.Add(NewJob(providerId, customerId));
        Assert.True(await DeleteAsync(database, providerId, customerId));

        Assert.False(await repository.SaveChangesAsync(CancellationToken.None));

        // Nothing stays tracked, so a later save does not send the Job again.
        Assert.Empty(dbContext.ChangeTracker.Entries());
        Assert.False(await dbContext.Jobs.AnyAsync(job => job.CustomerId == customerId));
    }

    // A rename fails on the Version (no row to update); an added phone fails on its INSERT.
    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task An_edit_of_a_Customer_deleted_before_the_save_is_a_lost_save(bool addPhone)
    {
        var database = await SharedDatabaseAsync();
        var providerId = await SaveProviderAsync(database);
        var customerId = await SaveCustomerAsync(database, providerId);
        await using var dbContext = CreateContext(database, providerId);
        var repository = new CustomerRepository(dbContext);
        Rename((await repository.FindAsync(customerId, CancellationToken.None))!, addPhone ? ["5554567890"] : []);
        Assert.True(await DeleteAsync(database, providerId, customerId));

        Assert.False(await repository.SaveChangesAsync(CancellationToken.None));

        Assert.Equal((0, 0, 0), await CountRowsAsync(database, customerId));
    }

    private static Task<string> SharedDatabaseAsync() => SqlServerTestDatabase.GetConnectionStringAsync();

    private static async Task<string> RowVersionsDatabaseAsync()
    {
        var database = await SqlServerTestDatabase.GetOwnMigratedDatabaseConnectionStringAsync();
        await using var dbContext = CreateContext(database, currentProviderId: null);
        await dbContext.Database.ExecuteSqlAsync($"ALTER DATABASE CURRENT SET READ_COMMITTED_SNAPSHOT ON WITH ROLLBACK IMMEDIATE");
        return database;
    }

    private static AppDbContext CreateContext(string database, Guid? currentProviderId)
    {
        var options = new DbContextOptionsBuilder<AppDbContext>().UseSqlServer(database).Options;
        ICurrentProvider currentProvider = currentProviderId is { } id ? new SignedIn(id) : NoCurrentProvider.Instance;
        return new AppDbContext(options, currentProvider);
    }

    private static async Task<Guid> SaveProviderAsync(string database)
    {
        await using var dbContext = CreateContext(database, currentProviderId: null);
        var email = $"customer.delete.{Guid.NewGuid():N}@example.com";
        var user = new ApplicationUser
        {
            UserName = email,
            NormalizedUserName = email.ToUpperInvariant(),
            Email = email,
            NormalizedEmail = email.ToUpperInvariant(),
        };
        var provider = Provider.Create(user.Id, DateTimeOffset.UtcNow, Chicago);
        dbContext.Users.Add(user);
        dbContext.Providers.Add(provider);
        await dbContext.SaveChangesAsync();
        return provider.Id;
    }

    /// <summary>A Customer with two phones, one Address and no Jobs.</summary>
    private static async Task<Guid> SaveCustomerAsync(string database, Guid providerId)
    {
        await using var dbContext = CreateContext(database, providerId);
        var customer = Customer.Create(
            providerId,
            DateTimeOffset.UtcNow,
            "Test Customer",
            "customer@example.com",
            ["5552345678", "5553456789"],
            [new CustomerAddressInput("12 Main St", CustomerAddressLabel.Home)],
            null,
            null,
            null);
        dbContext.Customers.Add(customer);
        await dbContext.SaveChangesAsync();
        return customer.Id;
    }

    private static Job NewJob(Guid providerId, Guid customerId) => Job.Create(
        providerId,
        customerId,
        DateTimeOffset.UtcNow,
        Chicago,
        null,
        "Fix kitchen sink",
        [new VisitInput(DateOnly.FromDateTime(DateTime.UtcNow).AddDays(2), new TimeOnly(9, 0), new TimeOnly(10, 0), "Fix the leak")]);

    private static async Task SaveJobAsync(string database, Guid providerId, Guid customerId, JobStatus status = JobStatus.Active)
    {
        await using var dbContext = CreateContext(database, providerId);
        var job = NewJob(providerId, customerId);
        if (status == JobStatus.Completed)
        {
            job.Complete(Day);
        }
        else if (status == JobStatus.Canceled)
        {
            job.Cancel(Day, TestDocumentDetails.Any);
        }

        Assert.Equal(status, job.Status);
        dbContext.Jobs.Add(job);
        await dbContext.SaveChangesAsync();
    }

    private static async Task ChangeAsync(string database, Guid providerId, Guid customerId, Action<Customer> change)
    {
        await using var dbContext = CreateContext(database, providerId);
        var repository = new CustomerRepository(dbContext);
        change((await repository.FindAsync(customerId, CancellationToken.None))!);
        Assert.True(await repository.SaveChangesAsync(CancellationToken.None));
    }

    private static void Rename(Customer customer, params string[] morePhones) => customer.Update(
        "Renamed Customer",
        customer.Email,
        [.. customer.Phones.Select(phone => phone.Number), .. morePhones],
        [new CustomerAddressInput("12 Main St", CustomerAddressLabel.Home)],
        null,
        null,
        null);

    private static async Task<bool> DeleteAsync(string database, Guid providerId, Guid customerId)
    {
        await using var dbContext = CreateContext(database, providerId);
        return await new CustomerRepository(dbContext).DeleteWithoutJobsAsync(customerId, CancellationToken.None);
    }

    private static async Task<CustomerDetails?> ReadAsync(string database, Guid providerId, Guid customerId)
    {
        await using var dbContext = CreateContext(database, providerId);
        return await new CustomerReader(dbContext).FindAsync(customerId, CancellationToken.None);
    }

    /// <summary>The rows of the Customer in every table the delete touches, read past the isolation filter.</summary>
    private static async Task<(int Customers, int Phones, int Addresses)> CountRowsAsync(string database, Guid customerId)
    {
        await using var dbContext = CreateContext(database, currentProviderId: null);
        return (
            await dbContext.Database.SqlQuery<int>($"SELECT COUNT(*) AS [Value] FROM Customers WHERE Id = {customerId}").SingleAsync(),
            await dbContext.Database.SqlQuery<int>($"SELECT COUNT(*) AS [Value] FROM CustomerPhones WHERE CustomerId = {customerId}").SingleAsync(),
            await dbContext.Database.SqlQuery<int>($"SELECT COUNT(*) AS [Value] FROM CustomerAddresses WHERE CustomerId = {customerId}").SingleAsync());
    }

    private static async Task WaitUntilBlockedByAsync(string database, int session, Task deleting)
    {
        await using var watcher = CreateContext(database, currentProviderId: null);
        for (var attempt = 0; attempt < 100; attempt++)
        {
            var blocked = await watcher.Database
                .SqlQuery<int>($"SELECT COUNT(*) AS [Value] FROM sys.dm_exec_requests WHERE blocking_session_id = {session}")
                .SingleAsync();
            if (blocked > 0)
            {
                return;
            }

            Assert.False(deleting.IsCompleted, "The delete ended before it met the other device's change.");
            await Task.Delay(50);
        }

        Assert.Fail("The delete was never blocked by the other device's change.");
    }

    private sealed class SignedIn(Guid providerId) : ICurrentProvider
    {
        public Guid? ProviderId => providerId;
    }
}