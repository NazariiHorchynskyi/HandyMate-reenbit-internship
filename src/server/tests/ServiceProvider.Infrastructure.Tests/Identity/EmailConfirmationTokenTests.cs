using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;

using ServiceProvider.Infrastructure.Identity;

namespace ServiceProvider.Infrastructure.Tests.Identity;

/// <summary>
/// The email confirmation token as registered by AddInfrastructure, checked with Identity's real UserManager.
/// No database is needed: token creation and checking only read the user object that is passed in.
/// </summary>
public sealed class EmailConfirmationTokenTests
{
    private const string Purpose = UserManager<ApplicationUser>.ConfirmEmailTokenPurpose;

    [Fact]
    public async Task Token_ForTheSameUser_IsValid()
    {
        using var services = InfrastructureServices.Build();
        var (userManager, user) = Resolve(services);

        var token = await userManager.GenerateEmailConfirmationTokenAsync(user);

        Assert.True(await VerifyAsync(userManager, user, token));
    }

    [Fact]
    public async Task Token_ForAnotherUser_IsInvalid()
    {
        using var services = InfrastructureServices.Build();
        var (userManager, user) = Resolve(services);
        var other = NewUser();

        var token = await userManager.GenerateEmailConfirmationTokenAsync(user);

        Assert.False(await VerifyAsync(userManager, other, token));
    }

    [Fact]
    public async Task Token_WithOneCharacterChanged_IsInvalid()
    {
        using var services = InfrastructureServices.Build();
        var (userManager, user) = Resolve(services);
        var token = await userManager.GenerateEmailConfirmationTokenAsync(user);

        var characters = token.ToCharArray();
        characters[20] = characters[20] == 'A' ? 'B' : 'A';

        Assert.False(await VerifyAsync(userManager, user, new string(characters)));
    }

    [Fact]
    public async Task Token_AfterTheSecurityStampChanged_IsInvalid()
    {
        using var services = InfrastructureServices.Build();
        var (userManager, user) = Resolve(services);
        var token = await userManager.GenerateEmailConfirmationTokenAsync(user);

        user.SecurityStamp = Guid.NewGuid().ToString();

        Assert.False(await VerifyAsync(userManager, user, token));
    }

    [Fact]
    public async Task Token_IsNotValidForAnotherPurpose()
    {
        using var services = InfrastructureServices.Build();
        var (userManager, user) = Resolve(services);
        var token = await userManager.GenerateEmailConfirmationTokenAsync(user);

        var valid = await userManager.VerifyUserTokenAsync(
            user, userManager.Options.Tokens.EmailConfirmationTokenProvider, "ResetPassword", token);

        Assert.False(valid);
    }

    [Fact]
    public async Task Token_AfterItsLifespan_IsInvalid()
    {
        using var services = InfrastructureServices.Build(configureServices: configured =>
            configured.Configure<EmailConfirmationTokenProviderOptions>(options => options.TokenLifespan = TimeSpan.FromSeconds(1)));
        var (userManager, user) = Resolve(services);
        var token = await userManager.GenerateEmailConfirmationTokenAsync(user);
        Assert.True(await VerifyAsync(userManager, user, token));

        await Task.Delay(TimeSpan.FromSeconds(2));

        Assert.False(await VerifyAsync(userManager, user, token));
    }

    [Fact]
    public async Task Token_CreatedWithAnotherKeyRing_IsInvalidAndDoesNotThrow()
    {
        // What a restart does: the new process has a different key ring (keys are on the container's disk), so a link
        // emailed before cannot be read. Identity must answer "invalid", not fail with a cryptographic error.
        using var firstProcess = InfrastructureServices.Build();
        using var secondProcess = InfrastructureServices.Build();
        var (firstManager, user) = Resolve(firstProcess);
        var (secondManager, _) = Resolve(secondProcess);
        var token = await firstManager.GenerateEmailConfirmationTokenAsync(user);
        Assert.True(await VerifyAsync(firstManager, user, token));

        var valid = await VerifyAsync(secondManager, user, token);

        Assert.False(valid);
    }

    [Fact]
    public void Lifespan_IsSixtyMinutes()
    {
        using var services = InfrastructureServices.Build();

        var options = services.GetRequiredService<IOptions<EmailConfirmationTokenProviderOptions>>().Value;

        Assert.Equal(TimeSpan.FromMinutes(60), options.TokenLifespan);
        Assert.Equal(options.TokenLifespan, EmailConfirmationTokenProvider.Lifespan);
    }

    [Fact]
    public void OtherTokens_KeepIdentitysDefaultLifespan()
    {
        using var services = InfrastructureServices.Build();

        var defaultOptions = services.GetRequiredService<IOptions<DataProtectionTokenProviderOptions>>().Value;

        // The 60 minutes are set on the two link providers only (confirmation, and password reset in Story 1.4),
        // not on Identity's default options that every other token uses.
        Assert.Equal(TimeSpan.FromDays(1), defaultOptions.TokenLifespan);
    }

    [Fact]
    public void ConfirmationProvider_IsTheOneIdentityUsesForEmailConfirmation()
    {
        using var services = InfrastructureServices.Build();

        var identityOptions = services.GetRequiredService<IOptions<IdentityOptions>>().Value;

        Assert.Equal(EmailConfirmationTokenProvider.ProviderName, identityOptions.Tokens.EmailConfirmationTokenProvider);
        Assert.Equal(typeof(EmailConfirmationTokenProvider), identityOptions.Tokens.ProviderMap[EmailConfirmationTokenProvider.ProviderName].ProviderType);
    }

    private static Task<bool> VerifyAsync(UserManager<ApplicationUser> userManager, ApplicationUser user, string token) =>
        userManager.VerifyUserTokenAsync(user, userManager.Options.Tokens.EmailConfirmationTokenProvider, Purpose, token);

    private static (UserManager<ApplicationUser> UserManager, ApplicationUser User) Resolve(IServiceProvider services)
    {
        var scope = services.CreateScope();

        return (scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>(), NewUser());
    }

    private static ApplicationUser NewUser() => new()
    {
        UserName = "provider@example.com",
        Email = "provider@example.com",
        SecurityStamp = Guid.NewGuid().ToString(),
    };
}