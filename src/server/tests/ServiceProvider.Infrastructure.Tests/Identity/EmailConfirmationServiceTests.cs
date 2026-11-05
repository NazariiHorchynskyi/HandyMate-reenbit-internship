using Microsoft.AspNetCore.Identity;

using NSubstitute;

using ServiceProvider.Infrastructure.Identity;

namespace ServiceProvider.Infrastructure.Tests.Identity;

public sealed class EmailConfirmationServiceTests
{
    private const string Email = "provider@example.com";
    private const string Token = "token";

    // UserManager is a class: the substitute replaces its virtual methods and needs only a store for the constructor.
    private readonly UserManager<ApplicationUser> _userManager = Substitute.For<UserManager<ApplicationUser>>(
        Substitute.For<IUserStore<ApplicationUser>>(), null, null, null, null, null, null, null, null);

    private readonly EmailConfirmationService _service;

    public EmailConfirmationServiceTests()
    {
        _service = new EmailConfirmationService(_userManager);
    }

    [Fact]
    public async Task CreateToken_UnconfirmedUser_ReturnsUserIdAndToken()
    {
        var user = new ApplicationUser { Email = Email, EmailConfirmed = false };
        _userManager.FindByEmailAsync(Email).Returns(user);
        _userManager.GenerateEmailConfirmationTokenAsync(user).Returns(Token);

        var result = await _service.CreateTokenAsync(Email, CancellationToken.None);

        Assert.Equal(new ConfirmationTokenValues(user.Id, Token), Values(result));
    }

    [Fact]
    public async Task CreateToken_UnknownEmail_ReturnsNull()
    {
        _userManager.FindByEmailAsync(Email).Returns((ApplicationUser?)null);

        Assert.Null(await _service.CreateTokenAsync(Email, CancellationToken.None));
    }

    [Fact]
    public async Task CreateToken_ConfirmedUser_ReturnsNullWithoutCreatingAToken()
    {
        _userManager.FindByEmailAsync(Email).Returns(new ApplicationUser { Email = Email, EmailConfirmed = true });

        Assert.Null(await _service.CreateTokenAsync(Email, CancellationToken.None));
        await _userManager.DidNotReceiveWithAnyArgs().GenerateEmailConfirmationTokenAsync(default!);
    }

    [Fact]
    public async Task Confirm_UnknownUser_ReturnsFalse()
    {
        var userId = Guid.NewGuid();
        _userManager.FindByIdAsync(userId.ToString()).Returns((ApplicationUser?)null);

        Assert.False(await _service.ConfirmAsync(userId, Token, CancellationToken.None));
    }

    [Fact]
    public async Task Confirm_ValidToken_ReturnsTrue()
    {
        var user = new ApplicationUser();
        _userManager.FindByIdAsync(user.Id.ToString()).Returns(user);
        _userManager.ConfirmEmailAsync(user, Token).Returns(IdentityResult.Success);

        Assert.True(await _service.ConfirmAsync(user.Id, Token, CancellationToken.None));
    }

    [Fact]
    public async Task Confirm_WrongToken_ReturnsFalse()
    {
        var user = new ApplicationUser();
        _userManager.FindByIdAsync(user.Id.ToString()).Returns(user);
        _userManager.ConfirmEmailAsync(user, Token).Returns(IdentityResult.Failed(new IdentityError { Code = "InvalidToken" }));

        Assert.False(await _service.ConfirmAsync(user.Id, Token, CancellationToken.None));
    }

    [Fact]
    public async Task Confirm_AlreadyConfirmedUser_ReturnsTrueWithoutCheckingTheToken()
    {
        var user = new ApplicationUser { EmailConfirmed = true };
        _userManager.FindByIdAsync(user.Id.ToString()).Returns(user);

        Assert.True(await _service.ConfirmAsync(user.Id, "any token", CancellationToken.None));
        await _userManager.DidNotReceiveWithAnyArgs().ConfirmEmailAsync(default!, default!);
    }

    [Fact]
    public async Task Confirm_SaveFailsAfterIdentitySetTheFlag_ReturnsFalse()
    {
        var user = new ApplicationUser { EmailConfirmed = false };
        _userManager.FindByIdAsync(user.Id.ToString()).Returns(user);
        _userManager.ConfirmEmailAsync(user, Token).Returns(call =>
        {
            // What Identity does: the flag is set on the object first, then the save fails (here: a concurrency conflict).
            call.Arg<ApplicationUser>().EmailConfirmed = true;
            return IdentityResult.Failed(new IdentityError { Code = "ConcurrencyFailure" });
        });

        // The object says "confirmed", the database does not: the answer must follow the save, not the object.
        Assert.False(await _service.ConfirmAsync(user.Id, Token, CancellationToken.None));
    }

    private static ConfirmationTokenValues? Values(ServiceProvider.Application.Auth.ConfirmationToken? token) =>
        token is null ? null : new ConfirmationTokenValues(token.UserId, token.Token);

    private sealed record ConfirmationTokenValues(Guid UserId, string Token);
}