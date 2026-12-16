// The Migrations folder is treated as generated code (.editorconfig), where nullable annotations need this directive.
#nullable enable

using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

using ServiceProvider.Application.Providers;
using ServiceProvider.Domain.Providers;
using ServiceProvider.Infrastructure.Identity;
using ServiceProvider.Infrastructure.Persistence;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Infrastructure.Tests.Persistence.Migrations;

/// <summary>
/// The <c>AddNotifications</c> migration (Story 6.7, Design Note 6.7-T1, decisions A1 and B1): the two tables, their
/// <c>CHECK</c> constraints and the <c>Notifications</c> columns. The tests read and write the shared test database, which every
/// migration has been applied to, with plain SQL.
/// </summary>
public sealed class AddNotificationsMigrationTests
{
    [Fact]
    public async Task Notifications_has_the_copied_columns_with_a_nullable_ReadAt_and_no_key_to_a_document()
    {
        await using var dbContext = await CreateContextAsync();

        var columns = await dbContext.Database
            .SqlQuery<ColumnRow>($"""
                SELECT COLUMN_NAME AS Name, DATA_TYPE AS DataType, IS_NULLABLE AS IsNullable
                FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME = 'Notifications' ORDER BY COLUMN_NAME
                """)
            .ToListAsync();

        Assert.Equal(
            [
                new ColumnRow("Comment", "nvarchar", "YES"),
                new ColumnRow("CustomerName", "nvarchar", "NO"),
                new ColumnRow("DocumentId", "uniqueidentifier", "NO"),
                new ColumnRow("DocumentNumber", "varchar", "NO"),
                new ColumnRow("Id", "uniqueidentifier", "NO"),
                new ColumnRow("JobTitle", "nvarchar", "NO"),
                new ColumnRow("OccurredAt", "datetimeoffset", "NO"),
                new ColumnRow("ProviderId", "uniqueidentifier", "NO"),
                new ColumnRow("ReadAt", "datetimeoffset", "YES"),
                new ColumnRow("Total", "decimal", "NO"),
                new ColumnRow("Type", "nvarchar", "NO"),
            ],
            columns);

        // Only the Provider: a deleted Estimate, Invoice or Job never takes a card with it (decision 8).
        var foreignKeys = await dbContext.Database
            .SqlQuery<string>($"""
                SELECT name AS Value FROM sys.foreign_keys WHERE parent_object_id = OBJECT_ID('Notifications')
                """)
            .ToListAsync();
        Assert.Equal(["FK_Notifications_Providers_ProviderId"], foreignKeys);
    }

    [Theory]
    [InlineData("EstimateApproved")]
    [InlineData("EstimateRejected")]
    [InlineData("InvoiceRejected")]
    [InlineData("InvoicePaid")]
    public async Task Type_accepts_every_known_notification_type(string type)
    {
        await using var dbContext = await CreateContextAsync();
        var providerId = await InsertProviderAsync(dbContext);

        var id = await InsertNotificationAsync(dbContext, providerId, type);

        Assert.Equal(type, await dbContext.Database.SqlQuery<string>($"SELECT Type AS Value FROM Notifications WHERE Id = {id}").SingleAsync());
    }

    [Theory]
    [InlineData("EstimateNotApproved")]
    [InlineData("JobCompleted")]
    [InlineData("")]
    public async Task Type_refuses_any_other_value(string type)
    {
        await using var dbContext = await CreateContextAsync();
        var providerId = await InsertProviderAsync(dbContext);

        await Assert.ThrowsAsync<SqlException>(() => InsertNotificationAsync(dbContext, providerId, type));

        Assert.Equal(0, await dbContext.Database.SqlQuery<int>($"SELECT COUNT(*) AS Value FROM Notifications WHERE ProviderId = {providerId}").SingleAsync());
    }

    [Theory]
    [InlineData("Estimates")]
    [InlineData("Invoices")]
    public async Task ProviderTabSeen_accepts_every_known_tab_once_per_Provider(string tab)
    {
        await using var dbContext = await CreateContextAsync();
        var providerId = await InsertProviderAsync(dbContext);
        var seenAt = new DateTimeOffset(2026, 12, 15, 10, 0, 0, TimeSpan.Zero);

        await InsertTabSeenAsync(dbContext, providerId, tab, seenAt);

        // The key is the Provider and the tab: a second row for the same pair is refused.
        await Assert.ThrowsAsync<SqlException>(() => InsertTabSeenAsync(dbContext, providerId, tab, seenAt.AddHours(1)));
        Assert.Equal(1, await dbContext.Database.SqlQuery<int>($"SELECT COUNT(*) AS Value FROM ProviderTabSeen WHERE ProviderId = {providerId}").SingleAsync());
    }

    [Theory]
    [InlineData("Jobs")]
    [InlineData("")]
    public async Task ProviderTabSeen_refuses_any_other_tab(string tab)
    {
        await using var dbContext = await CreateContextAsync();
        var providerId = await InsertProviderAsync(dbContext);

        await Assert.ThrowsAsync<SqlException>(() =>
            InsertTabSeenAsync(dbContext, providerId, tab, new DateTimeOffset(2026, 12, 15, 10, 0, 0, TimeSpan.Zero)));
    }

    [Fact]
    public async Task Notifications_keeps_the_filtered_unread_index_and_the_tab_index_with_their_columns_in_order()
    {
        await using var dbContext = await CreateContextAsync();

        var indexes = await dbContext.Database
            .SqlQuery<IndexRow>($"""
                SELECT i.name AS Name, i.filter_definition AS Filter, STRING_AGG(c.name, ',') WITHIN GROUP (ORDER BY ic.key_ordinal) AS KeyColumns
                FROM sys.indexes i
                JOIN sys.index_columns ic ON ic.object_id = i.object_id AND ic.index_id = i.index_id AND ic.is_included_column = 0
                JOIN sys.columns c ON c.object_id = ic.object_id AND c.column_id = ic.column_id
                WHERE i.object_id = OBJECT_ID('Notifications') AND i.is_primary_key = 0
                GROUP BY i.name, i.filter_definition
                ORDER BY i.name
                """)
            .ToListAsync();

        // The list and the bell read only the unread rows of one Provider: the index must stay filtered on ReadAt, or every
        // poll of the bell becomes a scan.
        Assert.Equal(
            [
                new IndexRow("IX_Notifications_ProviderId_Type_OccurredAt", null, "ProviderId,Type,OccurredAt"),
                new IndexRow("IX_Notifications_Unread", "([ReadAt] IS NULL)", "ProviderId,OccurredAt,Id"),
            ],
            indexes);
    }

    [Fact]
    public async Task Deleting_a_Provider_deletes_its_notifications_and_tab_times_but_not_another_Providers()
    {
        await using var dbContext = await CreateContextAsync();
        var gone = await InsertProviderAsync(dbContext);
        var kept = await InsertProviderAsync(dbContext);
        var seenAt = new DateTimeOffset(2026, 12, 15, 10, 0, 0, TimeSpan.Zero);
        await InsertNotificationAsync(dbContext, gone, "EstimateApproved");
        await InsertTabSeenAsync(dbContext, gone, "Estimates", seenAt);
        await InsertNotificationAsync(dbContext, kept, "InvoicePaid");
        await InsertTabSeenAsync(dbContext, kept, "Invoices", seenAt);

        await dbContext.Database.ExecuteSqlAsync($"DELETE FROM Providers WHERE Id = {gone}");

        Assert.Equal(0, await dbContext.Database.SqlQuery<int>($"SELECT COUNT(*) AS Value FROM Notifications WHERE ProviderId = {gone}").SingleAsync());
        Assert.Equal(0, await dbContext.Database.SqlQuery<int>($"SELECT COUNT(*) AS Value FROM ProviderTabSeen WHERE ProviderId = {gone}").SingleAsync());
        Assert.Equal(1, await dbContext.Database.SqlQuery<int>($"SELECT COUNT(*) AS Value FROM Notifications WHERE ProviderId = {kept}").SingleAsync());
        Assert.Equal(1, await dbContext.Database.SqlQuery<int>($"SELECT COUNT(*) AS Value FROM ProviderTabSeen WHERE ProviderId = {kept}").SingleAsync());
    }

    private static async Task<AppDbContext> CreateContextAsync()
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseSqlServer(await SqlServerTestDatabase.GetConnectionStringAsync())
            .Options;
        return new AppDbContext(options, NoCurrentProvider.Instance);
    }

    /// <summary>A user and a Provider of its own; the database is shared, so the rows are unique to the test.</summary>
    private static async Task<Guid> InsertProviderAsync(AppDbContext plain)
    {
        var email = $"notifications.{Guid.NewGuid():N}@example.com";
        var user = new ApplicationUser
        {
            UserName = email,
            NormalizedUserName = email.ToUpperInvariant(),
            Email = email,
            NormalizedEmail = email.ToUpperInvariant(),
        };
        var provider = Provider.Create(user.Id, DateTimeOffset.UtcNow, "America/Chicago");
        plain.Users.Add(user);
        plain.Providers.Add(provider);
        await plain.SaveChangesAsync();
        return provider.Id;
    }

    private static async Task<Guid> InsertNotificationAsync(AppDbContext dbContext, Guid providerId, string type)
    {
        var id = Guid.CreateVersion7();
        var occurredAt = new DateTimeOffset(2026, 12, 15, 9, 0, 0, TimeSpan.Zero);

        await dbContext.Database.ExecuteSqlAsync($"""
            INSERT INTO Notifications (Id, ProviderId, Type, DocumentId, DocumentNumber, CustomerName, JobTitle, Total, Comment, OccurredAt, ReadAt)
            VALUES ({id}, {providerId}, {type}, {Guid.NewGuid()}, 'E-0001', 'Test Customer', 'Fix kitchen sink', 90.00, NULL, {occurredAt}, NULL)
            """);
        return id;
    }

    private static Task InsertTabSeenAsync(AppDbContext dbContext, Guid providerId, string tab, DateTimeOffset seenAt) =>
        dbContext.Database.ExecuteSqlAsync($"""
            INSERT INTO ProviderTabSeen (ProviderId, Tab, SeenAt) VALUES ({providerId}, {tab}, {seenAt})
            """);

    private sealed record ColumnRow(string Name, string DataType, string IsNullable);

    private sealed record IndexRow(string Name, string? Filter, string KeyColumns);
}