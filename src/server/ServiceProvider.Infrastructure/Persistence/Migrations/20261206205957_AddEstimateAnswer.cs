using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ServiceProvider.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddEstimateAnswer : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<DateOnly>(
                name: "ApprovedOn",
                table: "Estimates",
                type: "date",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "CustomerComment",
                table: "Estimates",
                type: "nvarchar(1000)",
                maxLength: 1000,
                nullable: true);

            migrationBuilder.AddColumn<DateOnly>(
                name: "NotApprovedOn",
                table: "Estimates",
                type: "date",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "EstimateEvents",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    ProviderId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    EstimateId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    Type = table.Column<string>(type: "nvarchar(40)", maxLength: 40, nullable: false),
                    OccurredAt = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false),
                    On = table.Column<DateOnly>(type: "date", nullable: false),
                    Comment = table.Column<string>(type: "nvarchar(1000)", maxLength: 1000, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_EstimateEvents", x => x.Id);
                    table.CheckConstraint("CK_EstimateEvents_Type", "[Type] IN (N'EstimateApproved', N'EstimateNotApproved')");
                    table.ForeignKey(
                        name: "FK_EstimateEvents_Estimates_EstimateId",
                        column: x => x.EstimateId,
                        principalTable: "Estimates",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_EstimateEvents_Providers_ProviderId",
                        column: x => x.ProviderId,
                        principalTable: "Providers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "IX_EstimateEvents_EstimateId",
                table: "EstimateEvents",
                column: "EstimateId");

            migrationBuilder.CreateIndex(
                name: "IX_EstimateEvents_ProviderId",
                table: "EstimateEvents",
                column: "ProviderId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "EstimateEvents");

            migrationBuilder.DropColumn(
                name: "ApprovedOn",
                table: "Estimates");

            migrationBuilder.DropColumn(
                name: "CustomerComment",
                table: "Estimates");

            migrationBuilder.DropColumn(
                name: "NotApprovedOn",
                table: "Estimates");
        }
    }
}
