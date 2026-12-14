using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ServiceProvider.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddInvoiceLink : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "LinkExpiresAt",
                table: "Invoices",
                type: "datetimeoffset",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "LinkToken",
                table: "Invoices",
                type: "varchar(22)",
                unicode: false,
                maxLength: 22,
                nullable: true,
                collation: "Latin1_General_BIN2");

            migrationBuilder.CreateIndex(
                name: "IX_Invoices_LinkToken",
                table: "Invoices",
                column: "LinkToken",
                unique: true,
                filter: "[LinkToken] IS NOT NULL");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_Invoices_LinkToken",
                table: "Invoices");

            migrationBuilder.DropColumn(
                name: "LinkExpiresAt",
                table: "Invoices");

            migrationBuilder.DropColumn(
                name: "LinkToken",
                table: "Invoices");
        }
    }
}
