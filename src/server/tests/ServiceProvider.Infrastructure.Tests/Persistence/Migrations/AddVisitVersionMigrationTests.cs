// The Migrations folder is treated as generated code (.editorconfig), where nullable annotations need this directive.
#nullable enable

using Microsoft.EntityFrameworkCore;

using ServiceProvider.Infrastructure.Persistence;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Infrastructure.Tests.Persistence.Migrations;

/// <summary>
/// The <c>AddVisitVersion</c> migration (Story 3.3, Design Note 3.3-T1a/T1b, section 4.3): one new column on the Visits
/// table, so a Visit saved before it starts at version 0. The test reads the schema of the shared test database, which
/// every migration has been applied to; it names no migration, so 3.3-T1b only adds it.
/// </summary>
public sealed class AddVisitVersionMigrationTests
{
    [Fact]
    public async Task Visits_Version_is_an_int_that_is_not_null_and_defaults_to_0()
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseSqlServer(await SqlServerTestDatabase.GetConnectionStringAsync())
            .Options;
        await using var dbContext = new AppDbContext(options, NoCurrentProvider.Instance);

        var column = await dbContext.Database
            .SqlQuery<ColumnRow>($"""
                SELECT COLUMN_NAME AS Name, DATA_TYPE AS DataType, IS_NULLABLE AS IsNullable, COLUMN_DEFAULT AS DefaultValue
                FROM INFORMATION_SCHEMA.COLUMNS
                WHERE TABLE_NAME = 'Visits' AND COLUMN_NAME = 'Version'
                """)
            .SingleAsync();

        Assert.Equal(new ColumnRow("Version", "int", "NO", "((0))"), column);
    }

    private sealed record ColumnRow(string Name, string DataType, string IsNullable, string? DefaultValue);
}
