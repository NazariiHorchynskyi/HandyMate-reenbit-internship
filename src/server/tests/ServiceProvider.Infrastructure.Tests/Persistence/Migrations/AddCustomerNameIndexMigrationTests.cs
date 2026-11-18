// The Migrations folder is treated as generated code (.editorconfig), where nullable annotations need this directive.
#nullable enable

using Microsoft.EntityFrameworkCore;

using ServiceProvider.Application.Providers;
using ServiceProvider.Infrastructure.Persistence;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Infrastructure.Tests.Persistence.Migrations;

/// <summary>
/// The <c>AddCustomerNameIndex</c> migration (Story 2.2, Design Note 2.2-T2): the Customer list index replaces the
/// foreign key index on <c>ProviderId</c>, which it covers. Reads the shared, fully migrated test database.
/// </summary>
public sealed class AddCustomerNameIndexMigrationTests
{
    [Fact]
    public async Task Customers_has_the_ProviderId_Name_index_and_no_ProviderId_index()
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseSqlServer(await SqlServerTestDatabase.GetConnectionStringAsync())
            .Options;
        await using var dbContext = new AppDbContext(options, NoCurrentProvider.Instance);

        var columns = await dbContext.Database
            .SqlQuery<IndexColumnRow>($"""
                SELECT i.name AS IndexName, c.name AS ColumnName, CAST(ic.key_ordinal AS int) AS KeyOrdinal
                FROM sys.indexes AS i
                JOIN sys.index_columns AS ic ON ic.object_id = i.object_id AND ic.index_id = i.index_id
                JOIN sys.columns AS c ON c.object_id = ic.object_id AND c.column_id = ic.column_id
                WHERE i.object_id = OBJECT_ID('Customers') AND ic.is_included_column = 0
                    AND i.name IN ('IX_Customers_ProviderId_Name', 'IX_Customers_ProviderId')
                ORDER BY i.name, ic.key_ordinal
                """)
            .ToListAsync();

        Assert.Equal(
            [
                new IndexColumnRow("IX_Customers_ProviderId_Name", "ProviderId", 1),
                new IndexColumnRow("IX_Customers_ProviderId_Name", "Name", 2),
            ],
            columns);
    }

    private sealed record IndexColumnRow(string IndexName, string ColumnName, int KeyOrdinal);
}