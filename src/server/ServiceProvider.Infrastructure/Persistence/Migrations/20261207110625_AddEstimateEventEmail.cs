using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ServiceProvider.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddEstimateEventEmail : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "EmailAttempts",
                table: "EstimateEvents",
                type: "int",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "EmailDueAt",
                table: "EstimateEvents",
                type: "datetimeoffset",
                nullable: true);

            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "EmailFailedAt",
                table: "EstimateEvents",
                type: "datetimeoffset",
                nullable: true);

            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "EmailSentAt",
                table: "EstimateEvents",
                type: "datetimeoffset",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_EstimateEvents_EmailDue",
                table: "EstimateEvents",
                columns: new[] { "EmailDueAt", "OccurredAt" },
                filter: "[EmailSentAt] IS NULL AND [EmailFailedAt] IS NULL");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_EstimateEvents_EmailDue",
                table: "EstimateEvents");

            migrationBuilder.DropColumn(
                name: "EmailAttempts",
                table: "EstimateEvents");

            migrationBuilder.DropColumn(
                name: "EmailDueAt",
                table: "EstimateEvents");

            migrationBuilder.DropColumn(
                name: "EmailFailedAt",
                table: "EstimateEvents");

            migrationBuilder.DropColumn(
                name: "EmailSentAt",
                table: "EstimateEvents");
        }
    }
}
