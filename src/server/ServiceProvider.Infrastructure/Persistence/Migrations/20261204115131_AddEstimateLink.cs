using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ServiceProvider.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddEstimateLink : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "LinkExpiresAt",
                table: "Estimates",
                type: "datetimeoffset",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "LinkToken",
                table: "Estimates",
                type: "varchar(22)",
                unicode: false,
                maxLength: 22,
                nullable: true,
                collation: "Latin1_General_BIN2");

            migrationBuilder.CreateIndex(
                name: "IX_Estimates_LinkToken",
                table: "Estimates",
                column: "LinkToken",
                unique: true,
                filter: "[LinkToken] IS NOT NULL");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_Estimates_LinkToken",
                table: "Estimates");

            migrationBuilder.DropColumn(
                name: "LinkExpiresAt",
                table: "Estimates");

            migrationBuilder.DropColumn(
                name: "LinkToken",
                table: "Estimates");
        }
    }
}
