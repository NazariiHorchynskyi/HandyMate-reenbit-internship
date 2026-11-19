// The Migrations folder is treated as generated code (.editorconfig), where nullable annotations need this directive.
#nullable enable

using Microsoft.EntityFrameworkCore;

using ServiceProvider.Infrastructure.Persistence;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Infrastructure.Tests.Persistence.Migrations;

/// <summary>
/// The <c>AddCatalogItems</c> migration (Story 2.4, Design Note 2.4-T1a/T1b, section 4.3): a new table only, so no data
/// of an existing Provider changes. The tests read the schema of the shared test database, which every migration has
/// been applied to; they name no migration, so 2.4-T1b only adds it.
/// </summary>
public sealed class AddCatalogItemsMigrationTests
{
    [Fact]
    public async Task The_table_has_the_columns_of_the_Design_Note()
    {
        await using var dbContext = await CreateContextAsync();
        var columns = await dbContext.Database
            .SqlQuery<ColumnRow>($"""
                SELECT COLUMN_NAME AS Name, DATA_TYPE AS DataType, CHARACTER_MAXIMUM_LENGTH AS MaxLength,
                    CASE WHEN DATA_TYPE = 'decimal' THEN CAST(NUMERIC_PRECISION AS int) END AS Precision,
                    CASE WHEN DATA_TYPE = 'decimal' THEN NUMERIC_SCALE END AS Scale,
                    IS_NULLABLE AS IsNullable, COLUMN_DEFAULT AS DefaultValue
                FROM INFORMATION_SCHEMA.COLUMNS
                WHERE TABLE_NAME = 'CatalogItems'
                ORDER BY COLUMN_NAME
                """)
            .ToListAsync();

        Assert.Equal(
            [
                new ColumnRow("CreatedAt", "datetimeoffset", null, null, null, "NO", null),
                new ColumnRow("Id", "uniqueidentifier", null, null, null, "NO", null),
                new ColumnRow("Name", "nvarchar", 100, null, null, "NO", null),
                new ColumnRow("ProviderId", "uniqueidentifier", null, null, null, "NO", null),
                new ColumnRow("TaxStatus", "nvarchar", 20, null, null, "NO", null),
                new ColumnRow("Type", "nvarchar", 20, null, null, "NO", null),
                new ColumnRow("UnitPrice", "decimal", null, 9, 2, "NO", null),
                new ColumnRow("Version", "int", null, null, null, "NO", "((0))"),
            ],
            columns);
    }

    [Fact]
    public async Task The_list_is_served_by_a_non_unique_ProviderId_and_Name_index()
    {
        await using var dbContext = await CreateContextAsync();
        var indexes = await dbContext.Database
            .SqlQuery<IndexRow>($"""
                SELECT i.name AS Name, i.is_unique AS IsUnique,
                    STRING_AGG(c.name, ',') WITHIN GROUP (ORDER BY ic.key_ordinal) AS KeyColumns
                FROM sys.indexes i
                JOIN sys.index_columns ic ON ic.object_id = i.object_id AND ic.index_id = i.index_id AND ic.is_included_column = 0
                JOIN sys.columns c ON c.object_id = ic.object_id AND c.column_id = ic.column_id
                WHERE i.object_id = OBJECT_ID('CatalogItems') AND i.is_primary_key = 0
                GROUP BY i.name, i.is_unique
                ORDER BY i.name
                """)
            .ToListAsync();

        // Names don't have to be unique, so the index is not; it also covers the foreign key.
        Assert.Equal([new IndexRow("IX_CatalogItems_ProviderId_Name", false, "ProviderId,Name")], indexes);
    }

    [Fact]
    public async Task The_foreign_key_cascades_from_Providers_to_CatalogItems()
    {
        await using var dbContext = await CreateContextAsync();
        var keys = await dbContext.Database
            .SqlQuery<ForeignKeyRow>($"""
                SELECT OBJECT_NAME(parent_object_id) AS TableName, OBJECT_NAME(referenced_object_id) AS ReferencedTable,
                    delete_referential_action_desc AS OnDelete
                FROM sys.foreign_keys
                WHERE OBJECT_NAME(parent_object_id) = 'CatalogItems'
                """)
            .ToListAsync();

        Assert.Equal([new ForeignKeyRow("CatalogItems", "Providers", "CASCADE")], keys);
    }

    private static async Task<AppDbContext> CreateContextAsync()
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseSqlServer(await SqlServerTestDatabase.GetConnectionStringAsync())
            .Options;
        return new AppDbContext(options, NoCurrentProvider.Instance);
    }

    private sealed record ColumnRow(
        string Name,
        string DataType,
        int? MaxLength,
        int? Precision,
        int? Scale,
        string IsNullable,
        string? DefaultValue);

    private sealed record IndexRow(string Name, bool IsUnique, string KeyColumns);

    private sealed record ForeignKeyRow(string TableName, string ReferencedTable, string OnDelete);
}