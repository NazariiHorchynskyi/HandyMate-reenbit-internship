// The Migrations folder is treated as generated code (.editorconfig), where nullable annotations need this directive.
#nullable enable

using Microsoft.EntityFrameworkCore;

using ServiceProvider.Infrastructure.Persistence;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Infrastructure.Tests.Persistence.Migrations;

/// <summary>
/// The <c>AddJobs</c> migration (Story 3.1, Design Note 3.1-T1a/T1b, sections 3E and 4.3): two new tables only, so no
/// data of an existing Provider changes. The tests read the schema of the shared test database, which every migration
/// has been applied to; they name no migration, so 3.1-T1b only adds it.
/// </summary>
public sealed class AddJobsMigrationTests
{
    [Fact]
    public async Task The_Jobs_table_has_the_columns_of_the_Design_Note()
    {
        await using var dbContext = await CreateContextAsync();

        Assert.Equal(
            [
                new ColumnRow("Address", "nvarchar", 250, "YES", null),
                new ColumnRow("CanceledOn", "date", null, "YES", null),
                new ColumnRow("CreatedOn", "date", null, "NO", null),
                new ColumnRow("CustomerId", "uniqueidentifier", null, "NO", null),
                new ColumnRow("Description", "nvarchar", 100, "NO", null),
                new ColumnRow("Id", "uniqueidentifier", null, "NO", null),
                new ColumnRow("PaidOn", "date", null, "YES", null),
                new ColumnRow("ProviderId", "uniqueidentifier", null, "NO", null),
                new ColumnRow("Status", "nvarchar", 20, "NO", null),
                new ColumnRow("Version", "int", null, "NO", "((0))"),
            ],
            await ColumnsAsync(dbContext, "Jobs"));
    }

    [Fact]
    public async Task The_Visits_table_has_the_columns_of_the_Design_Note()
    {
        await using var dbContext = await CreateContextAsync();

        Assert.Equal(
            [
                new ColumnRow("Date", "date", null, "NO", null),
                new ColumnRow("EndTime", "time", null, "NO", null),
                new ColumnRow("Id", "uniqueidentifier", null, "NO", null),
                new ColumnRow("JobId", "uniqueidentifier", null, "NO", null),
                new ColumnRow("Position", "int", null, "NO", null),
                new ColumnRow("Purpose", "nvarchar", 100, "NO", null),
                new ColumnRow("StartTime", "time", null, "NO", null),
                new ColumnRow("Version", "int", null, "NO", "((0))"),
            ],
            await ColumnsAsync(dbContext, "Visits"));
    }

    [Fact]
    public async Task The_Jobs_list_is_served_by_a_non_unique_ProviderId_and_CreatedOn_index()
    {
        await using var dbContext = await CreateContextAsync();
        var indexes = await dbContext.Database
            .SqlQuery<IndexRow>($"""
                SELECT i.name AS Name, i.is_unique AS IsUnique,
                    STRING_AGG(c.name, ',') WITHIN GROUP (ORDER BY ic.key_ordinal) AS KeyColumns
                FROM sys.indexes i
                JOIN sys.index_columns ic ON ic.object_id = i.object_id AND ic.index_id = i.index_id AND ic.is_included_column = 0
                JOIN sys.columns c ON c.object_id = ic.object_id AND c.column_id = ic.column_id
                WHERE i.object_id = OBJECT_ID('Jobs') AND i.is_primary_key = 0
                GROUP BY i.name, i.is_unique
                ORDER BY i.name
                """)
            .ToListAsync();

        // The foreign key to Customers gets its own index from EF Core; only this one is part of the design.
        Assert.Contains(new IndexRow("IX_Jobs_ProviderId_CreatedOn", false, "ProviderId,CreatedOn"), indexes);
    }

    [Fact]
    public async Task The_foreign_keys_cascade_from_Providers_and_to_Visits_but_not_from_Customers()
    {
        await using var dbContext = await CreateContextAsync();
        var keys = await dbContext.Database
            .SqlQuery<ForeignKeyRow>($"""
                SELECT OBJECT_NAME(parent_object_id) AS TableName, OBJECT_NAME(referenced_object_id) AS ReferencedTable,
                    delete_referential_action_desc AS OnDelete
                FROM sys.foreign_keys
                WHERE OBJECT_NAME(parent_object_id) IN ('Jobs', 'Visits')
                ORDER BY TableName, ReferencedTable
                """)
            .ToListAsync();

        // SQL Server refuses two cascade paths to Jobs (Providers -> Customers -> Jobs and Providers -> Jobs), so the
        // Customer key takes no action (decision E1): it refuses the delete of a Customer with a Job.
        Assert.Equal(
            [
                new ForeignKeyRow("Jobs", "Customers", "NO_ACTION"),
                new ForeignKeyRow("Jobs", "Providers", "CASCADE"),
                new ForeignKeyRow("Visits", "Jobs", "CASCADE"),
            ],
            keys);
    }

    private static async Task<List<ColumnRow>> ColumnsAsync(AppDbContext dbContext, string table) =>
        await dbContext.Database
            .SqlQuery<ColumnRow>($"""
                SELECT COLUMN_NAME AS Name, DATA_TYPE AS DataType, CHARACTER_MAXIMUM_LENGTH AS MaxLength,
                    IS_NULLABLE AS IsNullable, COLUMN_DEFAULT AS DefaultValue
                FROM INFORMATION_SCHEMA.COLUMNS
                WHERE TABLE_NAME = {table}
                ORDER BY COLUMN_NAME
                """)
            .ToListAsync();

    private static async Task<AppDbContext> CreateContextAsync()
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseSqlServer(await SqlServerTestDatabase.GetConnectionStringAsync())
            .Options;
        return new AppDbContext(options, NoCurrentProvider.Instance);
    }

    private sealed record ColumnRow(string Name, string DataType, int? MaxLength, string IsNullable, string? DefaultValue);

    private sealed record IndexRow(string Name, bool IsUnique, string KeyColumns);

    private sealed record ForeignKeyRow(string TableName, string ReferencedTable, string OnDelete);
}