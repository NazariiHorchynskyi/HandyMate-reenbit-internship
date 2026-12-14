using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ServiceProvider.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddInvoiceRejection : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_InvoiceEvents_Invoices_InvoiceId",
                table: "InvoiceEvents");

            migrationBuilder.DropCheckConstraint(
                name: "CK_InvoiceEvents_Type",
                table: "InvoiceEvents");

            migrationBuilder.AddCheckConstraint(
                name: "CK_Invoices_Rejection",
                table: "Invoices",
                sql: "([Status] <> N'Rejected' OR ([RejectedOn] IS NOT NULL AND [CustomerComment] IS NOT NULL)) AND ([RejectedOn] IS NULL OR ([CustomerComment] IS NOT NULL AND [Status] IN (N'Rejected', N'Canceled')))");

            migrationBuilder.AddCheckConstraint(
                name: "CK_InvoiceEvents_Type",
                table: "InvoiceEvents",
                sql: "[Type] IN (N'InvoicePaid', N'InvoiceRejected')");

            migrationBuilder.AddForeignKey(
                name: "FK_InvoiceEvents_Invoices_InvoiceId",
                table: "InvoiceEvents",
                column: "InvoiceId",
                principalTable: "Invoices",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_InvoiceEvents_Invoices_InvoiceId",
                table: "InvoiceEvents");

            migrationBuilder.DropCheckConstraint(
                name: "CK_Invoices_Rejection",
                table: "Invoices");

            migrationBuilder.DropCheckConstraint(
                name: "CK_InvoiceEvents_Type",
                table: "InvoiceEvents");

            migrationBuilder.AddCheckConstraint(
                name: "CK_InvoiceEvents_Type",
                table: "InvoiceEvents",
                sql: "[Type] IN (N'InvoicePaid')");

            migrationBuilder.AddForeignKey(
                name: "FK_InvoiceEvents_Invoices_InvoiceId",
                table: "InvoiceEvents",
                column: "InvoiceId",
                principalTable: "Invoices",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);
        }
    }
}
