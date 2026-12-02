using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ServiceProvider.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddEstimateTaxAndTotals : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<decimal>(
                name: "Subtotal",
                table: "Estimates",
                type: "decimal(13,2)",
                precision: 13,
                scale: 2,
                nullable: false,
                defaultValue: 0m);

            migrationBuilder.AddColumn<decimal>(
                name: "Tax",
                table: "Estimates",
                type: "decimal(13,2)",
                precision: 13,
                scale: 2,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "TaxName",
                table: "Estimates",
                type: "nvarchar(30)",
                maxLength: 30,
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "TaxRate",
                table: "Estimates",
                type: "decimal(6,3)",
                precision: 6,
                scale: 3,
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "Total",
                table: "Estimates",
                type: "decimal(13,2)",
                precision: 13,
                scale: 2,
                nullable: false,
                defaultValue: 0m);

            // Every Estimate saved before this migration was saved without tax (the Tax settings were not used yet), so its
            // Subtotal and Total are the sum of its Line items, and TaxName, TaxRate and Tax stay null.
            migrationBuilder.Sql(
                """
                UPDATE estimate
                SET Subtotal = items.Amount, Total = items.Amount
                FROM Estimates AS estimate
                JOIN (
                    SELECT EstimateId, SUM(UnitPrice * Quantity) AS Amount
                    FROM EstimateLineItems
                    GROUP BY EstimateId
                ) AS items ON items.EstimateId = estimate.Id
                """);

            // The default only filled the existing rows: new Estimates always carry their money, so the defaults are dropped.
            migrationBuilder.AlterColumn<decimal>(
                name: "Subtotal",
                table: "Estimates",
                type: "decimal(13,2)",
                precision: 13,
                scale: 2,
                nullable: false,
                oldClrType: typeof(decimal),
                oldType: "decimal(13,2)",
                oldPrecision: 13,
                oldScale: 2,
                oldDefaultValue: 0m);

            migrationBuilder.AlterColumn<decimal>(
                name: "Total",
                table: "Estimates",
                type: "decimal(13,2)",
                precision: 13,
                scale: 2,
                nullable: false,
                oldClrType: typeof(decimal),
                oldType: "decimal(13,2)",
                oldPrecision: 13,
                oldScale: 2,
                oldDefaultValue: 0m);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "Subtotal",
                table: "Estimates");

            migrationBuilder.DropColumn(
                name: "Tax",
                table: "Estimates");

            migrationBuilder.DropColumn(
                name: "TaxName",
                table: "Estimates");

            migrationBuilder.DropColumn(
                name: "TaxRate",
                table: "Estimates");

            migrationBuilder.DropColumn(
                name: "Total",
                table: "Estimates");
        }
    }
}
