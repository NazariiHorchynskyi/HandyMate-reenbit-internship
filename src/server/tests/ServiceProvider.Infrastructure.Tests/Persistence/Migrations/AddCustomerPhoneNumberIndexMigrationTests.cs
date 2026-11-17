// The Migrations folder is treated as generated code (.editorconfig), where nullable annotations need this directive.
#nullable enable

using Microsoft.EntityFrameworkCore;

using ServiceProvider.Application.Providers;
using ServiceProvider.Infrastructure.Persistence;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Infrastructure.Tests.Persistence.Migrations;

/// <summary>
/// The <c>AddCustomerPhoneNumberIndex</c> migration (Story 2.1, Design Note 2.1-T3): an index on the phone number, for
/// the duplicate phone check. Not unique: Customers may share a number (a home phone), the check only warns. It reads
/// the shared test database, which is fully migrated.
/// </summary>
public sealed class AddCustomerPhoneNumberIndexMigrationTests
{
    [Fact]
    public async Task The_phone_number_has_a_non_unique_index()
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseSqlServer(await SqlServerTestDatabase.GetConnectionStringAsync())
            .Options;
        await using var dbContext = new AppDbContext(options, NoCurrentProvider.Instance);

        var indexes = await dbContext.Database
            .SqlQuery<IndexRow>($"""
                SELECT i.name AS Name, c.name AS ColumnName, i.is_unique AS IsUnique
                FROM sys.indexes AS i
                INNER JOIN sys.index_columns AS ic ON ic.object_id = i.object_id AND ic.index_id = i.index_id
                INNER JOIN sys.columns AS c ON c.object_id = ic.object_id AND c.column_id = ic.column_id
                WHERE i.object_id = OBJECT_ID('CustomerPhones') AND i.name = 'IX_CustomerPhones_Number'
                ORDER BY ic.key_ordinal
                """)
            .ToListAsync();

        Assert.Equal([new IndexRow("IX_CustomerPhones_Number", "Number", false)], indexes);
    }

    private sealed record IndexRow(string Name, string ColumnName, bool IsUnique);
}
