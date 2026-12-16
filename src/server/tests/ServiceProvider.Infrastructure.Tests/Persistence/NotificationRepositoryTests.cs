using System.Data.Common;

using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;

using ServiceProvider.Application.Providers;
using ServiceProvider.Domain.Notifications;
using ServiceProvider.Domain.Providers;
using ServiceProvider.Infrastructure.Identity;
using ServiceProvider.Infrastructure.Persistence;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Infrastructure.Tests.Persistence;

/// <summary>
/// <see cref="NotificationRepository"/> and <see cref="NotificationReader"/> on the test SQL Server container
/// (<see cref="SqlServerTestDatabase"/>), Design Note 6.7-T1: the unread list newest first and marked read in one transaction,
/// the bell, the tab dots and "opened now", and the isolation between Providers. Every test seeds Providers of its own, so the
/// tests share the database.
/// </summary>
public sealed class NotificationRepositoryTests
{
    private const string Chicago = "America/Chicago";

    private static readonly DateTimeOffset Base = new(2026, 12, 15, 9, 0, 0, TimeSpan.Zero);

    [Fact]
    public async Task The_list_returns_the_unread_rows_newest_first_marks_them_read_and_is_empty_next_time()
    {
        var providerId = await SeedProviderAsync();
        await AddAsync(providerId, NotificationType.EstimateApproved, Base, "E-0001");
        await AddAsync(providerId, NotificationType.InvoiceRejected, Base.AddMinutes(2), "I-0002", comment: "Too high");
        await AddAsync(providerId, NotificationType.InvoicePaid, Base.AddMinutes(1), "I-0001");
        var read = await AddAsync(providerId, NotificationType.EstimateRejected, Base.AddMinutes(3), "E-0009");
        await MarkReadAsync(read, Base.AddMinutes(5));

        var items = await RepositoryAsync(providerId, repository => repository.ReadUnreadAsync(Base.AddMinutes(10), CancellationToken.None));

        Assert.Equal(["I-0002", "I-0001", "E-0001"], items.Select(item => item.DocumentNumber));
        Assert.Equal("Too high", items[0].Comment);
        Assert.Equal(90m, items[0].Total);
        Assert.Equal("Fix kitchen sink", items[0].JobTitle);
        Assert.Equal("Test Customer", items[0].CustomerName);

        // The same rows are read from now on; the row that was already read keeps its own time.
        Assert.Empty(await RepositoryAsync(providerId, repository => repository.ReadUnreadAsync(Base.AddMinutes(20), CancellationToken.None)));
        Assert.False(await ReaderAsync(providerId, reader => reader.HasUnreadAsync(CancellationToken.None)));
        Assert.Equal(Base.AddMinutes(5), await ReadAtOfAsync(read));
    }

    [Fact]
    public async Task Two_lists_at_the_same_moment_never_return_the_same_card_and_together_return_every_card()
    {
        var providerId = await SeedProviderAsync();
        for (var i = 0; i < 30; i++)
        {
            await AddAsync(providerId, NotificationType.InvoicePaid, Base.AddSeconds(i), $"I-{i:0000}");
        }

        var first = RepositoryAsync(providerId, repository => repository.ReadUnreadAsync(Base.AddMinutes(10), CancellationToken.None));
        var second = RepositoryAsync(providerId, repository => repository.ReadUnreadAsync(Base.AddMinutes(11), CancellationToken.None));
        var lists = await Task.WhenAll(first, second);

        var numbers = lists.SelectMany(list => list).Select(item => item.DocumentNumber).ToList();
        Assert.Equal(30, numbers.Count);
        Assert.Equal(30, numbers.Distinct().Count());
    }

    [Fact]
    public async Task More_unread_rows_than_one_statement_can_take_as_parameters_are_all_returned_and_marked_read()
    {
        var providerId = await SeedProviderAsync();
        await using (var dbContext = await CreateContextAsync(providerId))
        {
            for (var i = 0; i < 2500; i++)
            {
                dbContext.Notifications.Add(Notification.For(
                    providerId, NotificationType.InvoicePaid, Guid.NewGuid(), $"I-{i:0000}", "Test Customer", "Fix kitchen sink", 90m, null, Base.AddSeconds(i)));
            }

            await dbContext.SaveChangesAsync();
        }

        var items = await RepositoryAsync(providerId, repository => repository.ReadUnreadAsync(Base.AddDays(1), CancellationToken.None));

        Assert.Equal(2500, items.Count);
        Assert.Equal("I-2499", items[0].DocumentNumber);
        Assert.False(await ReaderAsync(providerId, reader => reader.HasUnreadAsync(CancellationToken.None)));
    }

    [Fact]
    public async Task A_new_answer_after_a_list_shows_again_and_the_bell_is_on()
    {
        var providerId = await SeedProviderAsync();
        await AddAsync(providerId, NotificationType.EstimateApproved, Base, "E-0001");
        await RepositoryAsync(providerId, repository => repository.ReadUnreadAsync(Base.AddMinutes(1), CancellationToken.None));

        await AddAsync(providerId, NotificationType.InvoicePaid, Base.AddMinutes(2), "I-0001");

        Assert.True(await ReaderAsync(providerId, reader => reader.HasUnreadAsync(CancellationToken.None)));
        var items = await RepositoryAsync(providerId, repository => repository.ReadUnreadAsync(Base.AddMinutes(3), CancellationToken.None));
        Assert.Equal(["I-0001"], items.Select(item => item.DocumentNumber));
    }

    [Fact]
    public async Task An_Estimate_answer_lights_only_the_Estimates_dot_and_seen_clears_only_that_one()
    {
        var providerId = await SeedProviderAsync();
        Assert.Equal((false, false), await TabNewsAsync(providerId));

        await AddAsync(providerId, NotificationType.EstimateApproved, Base, "E-0001");
        Assert.Equal((true, false), await TabNewsAsync(providerId));

        await AddAsync(providerId, NotificationType.InvoicePaid, Base.AddMinutes(1), "I-0001");
        Assert.Equal((true, true), await TabNewsAsync(providerId));

        await SeenAsync(providerId, ProviderTab.Estimates, Base.AddMinutes(2));
        Assert.Equal((false, true), await TabNewsAsync(providerId));

        // A later Estimate answer brings the dot back; the second "opened now" of the same tab replaces the first.
        await AddAsync(providerId, NotificationType.EstimateRejected, Base.AddMinutes(3), "E-0002", comment: "Too high");
        Assert.Equal((true, true), await TabNewsAsync(providerId));
        await SeenAsync(providerId, ProviderTab.Estimates, Base.AddMinutes(4));
        Assert.Equal((false, true), await TabNewsAsync(providerId));
    }

    [Fact]
    public async Task Reading_the_list_leaves_both_dots_alone_and_seen_leaves_the_list_alone()
    {
        var providerId = await SeedProviderAsync();
        await AddAsync(providerId, NotificationType.EstimateApproved, Base, "E-0001");
        await AddAsync(providerId, NotificationType.InvoicePaid, Base, "I-0001");

        await RepositoryAsync(providerId, repository => repository.ReadUnreadAsync(Base.AddMinutes(1), CancellationToken.None));
        Assert.Equal((true, true), await TabNewsAsync(providerId));

        await SeenAsync(providerId, ProviderTab.Estimates, Base.AddMinutes(2));
        await SeenAsync(providerId, ProviderTab.Invoices, Base.AddMinutes(2));
        await AddAsync(providerId, NotificationType.EstimateRejected, Base.AddMinutes(3), "E-0002", comment: "Too high");
        var items = await RepositoryAsync(providerId, repository => repository.ReadUnreadAsync(Base.AddMinutes(4), CancellationToken.None));
        Assert.Equal(["E-0002"], items.Select(item => item.DocumentNumber));
    }

    [Fact]
    public async Task One_Provider_never_sees_reads_or_clears_another_Providers_rows()
    {
        var providerA = await SeedProviderAsync();
        var providerB = await SeedProviderAsync();
        await AddAsync(providerA, NotificationType.EstimateApproved, Base, "E-0001");

        // B reads its own list, asks the bell and marks both tabs seen: nothing of A's is touched.
        Assert.Empty(await RepositoryAsync(providerB, repository => repository.ReadUnreadAsync(Base.AddMinutes(1), CancellationToken.None)));
        Assert.False(await ReaderAsync(providerB, reader => reader.HasUnreadAsync(CancellationToken.None)));
        Assert.Equal((false, false), await TabNewsAsync(providerB));
        await SeenAsync(providerB, ProviderTab.Estimates, Base.AddMinutes(2));
        await SeenAsync(providerB, ProviderTab.Invoices, Base.AddMinutes(2));

        Assert.True(await ReaderAsync(providerA, reader => reader.HasUnreadAsync(CancellationToken.None)));
        Assert.Equal((true, false), await TabNewsAsync(providerA));
        var items = await RepositoryAsync(providerA, repository => repository.ReadUnreadAsync(Base.AddMinutes(3), CancellationToken.None));
        Assert.Equal(["E-0001"], items.Select(item => item.DocumentNumber));

        // A's own "opened now" is its own row: B's rows are still there and B's dots stay clear.
        Assert.Equal((false, false), await TabNewsAsync(providerB));
    }

    [Fact]
    public async Task Seen_when_another_request_inserts_the_row_first_writes_the_time_over_the_row_that_won()
    {
        var providerId = await SeedProviderAsync();
        await AddAsync(providerId, NotificationType.EstimateApproved, Base, "E-0001");

        // The first "opened now" of the tab finds no row, and the other request inserts it just before this INSERT runs.
        var race = new InsertRaceInterceptor(async () =>
        {
            await using var other = await CreateContextAsync(currentProviderId: null);
            await other.Database.ExecuteSqlAsync($"INSERT INTO ProviderTabSeen (ProviderId, Tab, SeenAt) VALUES ({providerId}, {nameof(ProviderTab.Estimates)}, {Base.AddMinutes(1)})");
        });
        await using (var dbContext = await CreateContextAsync(providerId, race))
        {
            await new NotificationRepository(dbContext).MarkTabSeenAsync(providerId, ProviderTab.Estimates, Base.AddMinutes(5), CancellationToken.None);
        }

        Assert.True(race.Fired);
        Assert.Equal(Base.AddMinutes(5), await SeenAtOfAsync(providerId, ProviderTab.Estimates));
        Assert.Equal((false, false), await TabNewsAsync(providerId));
    }

    private static async Task<(bool Estimates, bool Invoices)> TabNewsAsync(Guid providerId)
    {
        var news = await ReaderAsync(providerId, reader => reader.GetTabNewsAsync(CancellationToken.None));
        return (news.Estimates, news.Invoices);
    }

    private static async Task SeenAsync(Guid providerId, ProviderTab tab, DateTimeOffset seenAt)
    {
        await using var dbContext = await CreateContextAsync(providerId);
        await new NotificationRepository(dbContext).MarkTabSeenAsync(providerId, tab, seenAt, CancellationToken.None);
    }

    private static async Task<T> RepositoryAsync<T>(Guid providerId, Func<NotificationRepository, Task<T>> use)
    {
        await using var dbContext = await CreateContextAsync(providerId);
        return await use(new NotificationRepository(dbContext));
    }

    private static async Task<T> ReaderAsync<T>(Guid providerId, Func<NotificationReader, Task<T>> use)
    {
        await using var dbContext = await CreateContextAsync(providerId);
        return await use(new NotificationReader(dbContext));
    }

    private static async Task<Guid> AddAsync(
        Guid providerId, NotificationType type, DateTimeOffset occurredAt, string number, string? comment = null)
    {
        await using var dbContext = await CreateContextAsync(providerId);
        var notification = Notification.For(
            providerId, type, Guid.CreateVersion7(occurredAt), number, "Test Customer", "Fix kitchen sink", 90m, comment, occurredAt);
        dbContext.Notifications.Add(notification);
        await dbContext.SaveChangesAsync();
        return notification.Id;
    }

    private static async Task MarkReadAsync(Guid id, DateTimeOffset readAt)
    {
        await using var dbContext = await CreateContextAsync(currentProviderId: null);
        await dbContext.Database.ExecuteSqlAsync($"UPDATE Notifications SET ReadAt = {readAt} WHERE Id = {id}");
    }

    private static async Task<DateTimeOffset?> ReadAtOfAsync(Guid id)
    {
        await using var dbContext = await CreateContextAsync(currentProviderId: null);
        return await dbContext.Database
            .SqlQuery<DateTimeOffset?>($"SELECT ReadAt AS Value FROM Notifications WHERE Id = {id}")
            .SingleAsync();
    }

    private static async Task<DateTimeOffset> SeenAtOfAsync(Guid providerId, ProviderTab tab)
    {
        await using var dbContext = await CreateContextAsync(currentProviderId: null);
        var name = tab.ToString();
        return await dbContext.Database
            .SqlQuery<DateTimeOffset>($"SELECT SeenAt AS Value FROM ProviderTabSeen WHERE ProviderId = {providerId} AND Tab = {name}")
            .SingleAsync();
    }

    private static async Task<AppDbContext> CreateContextAsync(Guid? currentProviderId, params IInterceptor[] interceptors)
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseSqlServer(await SqlServerTestDatabase.GetConnectionStringAsync())
            .AddInterceptors(interceptors)
            .Options;
        ICurrentProvider currentProvider = currentProviderId is { } id ? new FixedCurrentProvider(id) : NoCurrentProvider.Instance;
        return new AppDbContext(options, currentProvider);
    }

    /// <summary>A new user with a Provider. The database is shared, so the rows are unique to the test.</summary>
    private static async Task<Guid> SeedProviderAsync()
    {
        await using var dbContext = await CreateContextAsync(currentProviderId: null);
        var email = $"notification.{Guid.NewGuid():N}@example.com";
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

    private sealed record FixedCurrentProvider(Guid? ProviderId) : ICurrentProvider;

    /// <summary>Runs <paramref name="before"/> once, just before the first INSERT into ProviderTabSeen: a second request that wins the race.</summary>
    private sealed class InsertRaceInterceptor(Func<Task> before) : DbCommandInterceptor
    {
        public bool Fired { get; private set; }

        public override async ValueTask<InterceptionResult<int>> NonQueryExecutingAsync(
            DbCommand command, CommandEventData eventData, InterceptionResult<int> result, CancellationToken cancellationToken = default)
        {
            await RunOnceAsync(command);
            return result;
        }

        public override async ValueTask<InterceptionResult<DbDataReader>> ReaderExecutingAsync(
            DbCommand command, CommandEventData eventData, InterceptionResult<DbDataReader> result, CancellationToken cancellationToken = default)
        {
            await RunOnceAsync(command);
            return result;
        }

        private async Task RunOnceAsync(DbCommand command)
        {
            if (!Fired && command.CommandText.Contains("INSERT INTO [ProviderTabSeen]", StringComparison.Ordinal))
            {
                Fired = true;
                await before();
            }
        }
    }
}