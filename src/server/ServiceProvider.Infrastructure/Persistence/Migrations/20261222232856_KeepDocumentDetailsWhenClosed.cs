using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ServiceProvider.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class KeepDocumentDetailsWhenClosed : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AlterColumn<string>(
                name: "CustomerName",
                table: "Invoices",
                type: "nvarchar(100)",
                maxLength: 100,
                nullable: true,
                oldClrType: typeof(string),
                oldType: "nvarchar(100)",
                oldMaxLength: 100);

            migrationBuilder.AddColumn<string>(
                name: "JobTitle",
                table: "Invoices",
                type: "nvarchar(100)",
                maxLength: 100,
                nullable: true);

            migrationBuilder.AlterColumn<string>(
                name: "CustomerName",
                table: "Estimates",
                type: "nvarchar(100)",
                maxLength: 100,
                nullable: true,
                oldClrType: typeof(string),
                oldType: "nvarchar(100)",
                oldMaxLength: 100);

            migrationBuilder.AddColumn<string>(
                name: "JobTitle",
                table: "Estimates",
                type: "nvarchar(100)",
                maxLength: 100,
                nullable: true);

            // The status decides which details a document shows (BUG-054). A closed one keeps its own: its title was never stored, so it gets
            // the Job's current one, which it shows today; its other three details stay. An open one stores none, so its old copies go.
            migrationBuilder.Sql(
                """
                UPDATE document
                SET JobTitle = job.Description
                FROM Estimates AS document
                JOIN Jobs AS job ON job.Id = document.JobId
                WHERE document.Status NOT IN (N'Draft', N'NotApproved')
                """);
            migrationBuilder.Sql(
                """
                UPDATE Estimates
                SET CustomerName = NULL, CustomerPhone = NULL, Address = NULL
                WHERE Status IN (N'Draft', N'NotApproved')
                """);
            migrationBuilder.Sql(
                """
                UPDATE document
                SET JobTitle = job.Description
                FROM Invoices AS document
                JOIN Jobs AS job ON job.Id = document.JobId
                WHERE document.Status NOT IN (N'Pending', N'Rejected')
                """);
            migrationBuilder.Sql(
                """
                UPDATE Invoices
                SET CustomerName = NULL, CustomerPhone = NULL, Address = NULL
                WHERE Status IN (N'Pending', N'Rejected')
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            // An open document gets a copy again, before the name is required: the current details, as the copies of its creation are gone.
            migrationBuilder.Sql(
                """
                UPDATE document
                SET CustomerName = customer.Name,
                    CustomerPhone = (SELECT TOP (1) phone.Number FROM CustomerPhones AS phone WHERE phone.CustomerId = customer.Id ORDER BY phone.Position),
                    Address = job.Address
                FROM Estimates AS document
                JOIN Jobs AS job ON job.Id = document.JobId
                JOIN Customers AS customer ON customer.Id = job.CustomerId
                WHERE document.Status IN (N'Draft', N'NotApproved')
                """);
            migrationBuilder.Sql(
                """
                UPDATE document
                SET CustomerName = customer.Name,
                    CustomerPhone = (SELECT TOP (1) phone.Number FROM CustomerPhones AS phone WHERE phone.CustomerId = customer.Id ORDER BY phone.Position),
                    Address = job.Address
                FROM Invoices AS document
                JOIN Jobs AS job ON job.Id = document.JobId
                JOIN Customers AS customer ON customer.Id = job.CustomerId
                WHERE document.Status IN (N'Pending', N'Rejected')
                """);

            migrationBuilder.DropColumn(
                name: "JobTitle",
                table: "Invoices");

            migrationBuilder.DropColumn(
                name: "JobTitle",
                table: "Estimates");

            migrationBuilder.AlterColumn<string>(
                name: "CustomerName",
                table: "Invoices",
                type: "nvarchar(100)",
                maxLength: 100,
                nullable: false,
                oldClrType: typeof(string),
                oldType: "nvarchar(100)",
                oldMaxLength: 100,
                oldNullable: true);

            migrationBuilder.AlterColumn<string>(
                name: "CustomerName",
                table: "Estimates",
                type: "nvarchar(100)",
                maxLength: 100,
                nullable: false,
                oldClrType: typeof(string),
                oldType: "nvarchar(100)",
                oldMaxLength: 100,
                oldNullable: true);
        }
    }
}
