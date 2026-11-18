using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ServiceProvider.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddCustomerNameIndex : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // Created before the old index is dropped, so the foreign key column always has an index.
            migrationBuilder.CreateIndex(
                name: "IX_Customers_ProviderId_Name",
                table: "Customers",
                columns: new[] { "ProviderId", "Name" });

            migrationBuilder.DropIndex(
                name: "IX_Customers_ProviderId",
                table: "Customers");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateIndex(
                name: "IX_Customers_ProviderId",
                table: "Customers",
                column: "ProviderId");

            migrationBuilder.DropIndex(
                name: "IX_Customers_ProviderId_Name",
                table: "Customers");
        }
    }
}
