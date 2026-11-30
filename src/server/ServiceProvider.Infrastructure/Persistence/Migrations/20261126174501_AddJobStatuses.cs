using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ServiceProvider.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddJobStatuses : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<DateOnly>(
                name: "CanceledOn",
                table: "Jobs",
                type: "date",
                nullable: true);

            migrationBuilder.AddColumn<DateOnly>(
                name: "PaidOn",
                table: "Jobs",
                type: "date",
                nullable: true);

            migrationBuilder.AddCheckConstraint(
                name: "CK_Jobs_Status",
                table: "Jobs",
                sql: "[Status] IN (N'Active', N'Completed', N'Canceled')");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "CK_Jobs_Status",
                table: "Jobs");

            migrationBuilder.DropColumn(
                name: "CanceledOn",
                table: "Jobs");

            migrationBuilder.DropColumn(
                name: "PaidOn",
                table: "Jobs");
        }
    }
}
