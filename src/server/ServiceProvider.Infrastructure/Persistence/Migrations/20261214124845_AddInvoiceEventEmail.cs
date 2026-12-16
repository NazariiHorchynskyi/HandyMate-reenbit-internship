using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ServiceProvider.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddInvoiceEventEmail : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "EmailAttempts",
                table: "InvoiceEvents",
                type: "int",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "EmailDueAt",
                table: "InvoiceEvents",
                type: "datetimeoffset",
                nullable: true);

            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "EmailFailedAt",
                table: "InvoiceEvents",
                type: "datetimeoffset",
                nullable: true);

            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "EmailSentAt",
                table: "InvoiceEvents",
                type: "datetimeoffset",
                nullable: true);

            // Design Note 5.10/5.11-T1, alternative C-A: an event that exists now is a payment made before the feature, so it is marked
            // as sent and nobody is mailed about an old test payment; an event saved later has the columns' defaults and is due.
            migrationBuilder.Sql("UPDATE InvoiceEvents SET EmailSentAt = OccurredAt");

            migrationBuilder.CreateIndex(
                name: "IX_InvoiceEvents_EmailDue",
                table: "InvoiceEvents",
                columns: new[] { "EmailDueAt", "OccurredAt" },
                filter: "[EmailSentAt] IS NULL AND [EmailFailedAt] IS NULL");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_InvoiceEvents_EmailDue",
                table: "InvoiceEvents");

            migrationBuilder.DropColumn(
                name: "EmailAttempts",
                table: "InvoiceEvents");

            migrationBuilder.DropColumn(
                name: "EmailDueAt",
                table: "InvoiceEvents");

            migrationBuilder.DropColumn(
                name: "EmailFailedAt",
                table: "InvoiceEvents");

            migrationBuilder.DropColumn(
                name: "EmailSentAt",
                table: "InvoiceEvents");
        }
    }
}
