using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.DependencyInjection;

using ServiceProvider.Infrastructure.Identity;

namespace ServiceProvider.Infrastructure.Tests.Identity;

/// <summary>D2 password rules, checked with Identity's real validators as registered by AddInfrastructure.</summary>
public sealed class IdentityOptionsSetupTests
{
    [Theory]
    [InlineData("Passwor1")]    // exactly 8 characters
    [InlineData("Password1")]   // no special character: allowed (D2)
    [InlineData("PASSWORD1")]   // no lowercase letter: allowed (D2)
    [InlineData("Pass word1!")] // spaces and special characters are allowed
    public async Task Password_MeetingD2_IsAccepted(string password)
    {
        var errors = await ValidatePasswordAsync(password);

        Assert.Empty(errors);
    }

    [Theory]
    [InlineData("Short1A", nameof(IdentityErrorDescriber.PasswordTooShort))]
    [InlineData("password1", nameof(IdentityErrorDescriber.PasswordRequiresUpper))]
    [InlineData("Password", nameof(IdentityErrorDescriber.PasswordRequiresDigit))]
    public async Task Password_BreakingD2_IsRejected(string password, string expectedError)
    {
        var errors = await ValidatePasswordAsync(password);

        Assert.Contains(expectedError, errors);
    }

    [Fact]
    public void UserOptions_RequireUniqueEmail_AndAllowAnyEmailCharacters()
    {
        var options = new IdentityOptions();

        IdentityOptionsSetup.Configure(options);

        Assert.True(options.User.RequireUniqueEmail);
        // Empty turns off Identity's user name character check, so emails like o'brien@example.com work.
        // (UserValidator itself is not called here: its uniqueness checks need a database.)
        Assert.Empty(options.User.AllowedUserNameCharacters);
    }

    private static async Task<IReadOnlyList<string>> ValidatePasswordAsync(string password)
    {
        using var services = InfrastructureServices.Build();
        using var scope = services.CreateScope();
        var userManager = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
        var user = new ApplicationUser { UserName = "provider@example.com", Email = "provider@example.com" };

        var errors = new List<string>();
        foreach (var validator in userManager.PasswordValidators)
        {
            var result = await validator.ValidateAsync(userManager, user, password);
            errors.AddRange(result.Errors.Select(e => e.Code));
        }

        return errors;
    }
}