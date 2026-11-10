using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;

using ServiceProvider.Infrastructure.Identity;

namespace ServiceProvider.Infrastructure.Tests.Identity;

/// <summary>
/// The password reset token as registered by AddInfrastructure, checked with Identity's real UserManager (Story 1.4).
/// No database is needed: token creation and checking only read the user object that is passed in.
/// </summary>
public sealed class PasswordResetTokenTests
{
    private const string Purpose = UserManager<ApplicationUser>.ResetPasswordTokenPurpose;

    [Fact]
    public async Task Token_ForTheSameUser_IsValid()
    {
        using var services = InfrastructureServices.Build();
        var (userManager, user) = Resolve(services);

        var token = await userManager.GeneratePasswordResetTokenAsync(user);

        Assert.True(await VerifyAsync(userManager, user, token));
    }

    [Fact]
    public async Task Token_ForAnotherUser_IsInvalid()
    {
        using var services = InfrastructureServices.Build();
        var (userManager, user) = Resolve(services);

        var token = await userManager.GeneratePasswordResetTokenAsync(user);

        Assert.False(await VerifyAsync(userManager, NewUser(), token));
    }

    [Fact]
    public async Task Token_WithOneCharacterChanged_IsInvalid()
    {
        using var services = InfrastructureServices.Build();
        var (userManager, user) = Resolve(services);
        var token = await userManager.GeneratePasswordResetTokenAsync(user);

        var characters = token.ToCharArray();
        characters[20] = characters[20] == 'A' ? 'B' : 'A';

        Assert.False(await VerifyAsync(userManager, user, new string(characters)));
    }

    [Fact]
    public async Task Every_open_token_stops_working_once_the_security_stamp_changes()
    {
        // A successful reset changes the stamp: the used link and every older unused link stop working (single use).
        using var services = InfrastructureServices.Build();
        var (userManager, user) = Resolve(services);
        var older = await userManager.GeneratePasswordResetTokenAsync(user);
        var used = await userManager.GeneratePasswordResetTokenAsync(user);
        Assert.True(await VerifyAsync(userManager, user, older));

        user.SecurityStamp = Guid.NewGuid().ToString();

        Assert.False(await VerifyAsync(userManager, user, used));
        Assert.False(await VerifyAsync(userManager, user, older));
    }

    [Fact]
    public async Task Token_AfterItsLifespan_IsInvalid()
    {
        using var services = InfrastructureServices.Build(configureServices: configured =>
            configured.Configure<PasswordResetTokenProviderOptions>(options => options.TokenLifespan = TimeSpan.FromSeconds(1)));
        var (userManager, user) = Resolve(services);
        var token = await userManager.GeneratePasswordResetTokenAsync(user);
        Assert.True(await VerifyAsync(userManager, user, token));

        await Task.Delay(TimeSpan.FromSeconds(2));

        Assert.False(await VerifyAsync(userManager, user, token));
    }

    [Fact]
    public async Task Reset_token_does_not_confirm_an_email_and_a_confirmation_token_does_not_reset_a_password()
    {
        using var services = InfrastructureServices.Build();
        var (userManager, user) = Resolve(services);
        var resetToken = await userManager.GeneratePasswordResetTokenAsync(user);
        var confirmationToken = await userManager.GenerateEmailConfirmationTokenAsync(user);

        var resetAsConfirmation = await userManager.VerifyUserTokenAsync(
            user, userManager.Options.Tokens.EmailConfirmationTokenProvider, UserManager<ApplicationUser>.ConfirmEmailTokenPurpose, resetToken);

        Assert.False(resetAsConfirmation);
        Assert.False(await VerifyAsync(userManager, user, confirmationToken));
    }

    [Fact]
    public void Lifespan_IsSixtyMinutes()
    {
        using var services = InfrastructureServices.Build();

        var options = services.GetRequiredService<IOptions<PasswordResetTokenProviderOptions>>().Value;

        Assert.Equal(TimeSpan.FromMinutes(60), options.TokenLifespan);
        Assert.Equal(options.TokenLifespan, PasswordResetTokenProvider.Lifespan);
    }

    [Fact]
    public void ResetProvider_IsTheOneIdentityUsesForPasswordReset()
    {
        using var services = InfrastructureServices.Build();

        var identityOptions = services.GetRequiredService<IOptions<IdentityOptions>>().Value;

        Assert.Equal(PasswordResetTokenProvider.ProviderName, identityOptions.Tokens.PasswordResetTokenProvider);
        Assert.Equal(typeof(PasswordResetTokenProvider), identityOptions.Tokens.ProviderMap[PasswordResetTokenProvider.ProviderName].ProviderType);
    }

    private static Task<bool> VerifyAsync(UserManager<ApplicationUser> userManager, ApplicationUser user, string token) =>
        userManager.VerifyUserTokenAsync(user, userManager.Options.Tokens.PasswordResetTokenProvider, Purpose, token);

    private static (UserManager<ApplicationUser> UserManager, ApplicationUser User) Resolve(IServiceProvider services)
    {
        var scope = services.CreateScope();

        return (scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>(), NewUser());
    }

    private static ApplicationUser NewUser() => new()
    {
        Id = Guid.NewGuid(),
        UserName = "provider@example.com",
        Email = "provider@example.com",
        SecurityStamp = Guid.NewGuid().ToString(),
    };
}