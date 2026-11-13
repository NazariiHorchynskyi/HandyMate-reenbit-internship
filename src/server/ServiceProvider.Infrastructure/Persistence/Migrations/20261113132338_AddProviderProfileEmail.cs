using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ServiceProvider.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddProviderProfileEmail : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "ProfileEmail",
                table: "Providers",
                type: "nvarchar(254)",
                maxLength: 254,
                nullable: true);

            // A one-time copy of the sign-in email into the new profile email. Version is not raised, so a profile that is
            // open on a device does not get a 409 from the deploy. A 255-256 character email does not fit the column and
            // stays empty. Down drops the column and the typed emails with it.
            migrationBuilder.Sql(
                """
                UPDATE p
                SET ProfileEmail = u.Email
                FROM Providers p
                JOIN AspNetUsers u ON u.Id = p.UserId
                WHERE LEN(u.Email) <= 254
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "ProfileEmail",
                table: "Providers");
        }
    }
}
