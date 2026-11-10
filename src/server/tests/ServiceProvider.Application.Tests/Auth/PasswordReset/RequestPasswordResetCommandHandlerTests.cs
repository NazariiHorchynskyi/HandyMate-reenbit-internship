using NSubstitute;

using ServiceProvider.Application.Auth;
using ServiceProvider.Application.Auth.PasswordReset;
using ServiceProvider.Application.Email;

namespace ServiceProvider.Application.Tests.Auth.PasswordReset;

public sealed class RequestPasswordResetCommandHandlerTests
{
    private const string Email = "provider@example.com";
    private const string Token = "secret+token/value==";

    private static readonly Guid UserId = Guid.Parse("0192f3a4-7c1e-7b52-9d6a-3f5e8a1b2c4d");
    private static readonly Uri Link = new("https://app.example.com/reset-password?userId=u&token=t");

    private readonly IAccountService _accountService = Substitute.For<IAccountService>();
    private readonly IResendThrottle _throttle = Substitute.For<IResendThrottle>();
    private readonly IClientLinkBuilder _linkBuilder = Substitute.For<IClientLinkBuilder>();
    private readonly IPasswordResetEmailQueue _queue = Substitute.For<IPasswordResetEmailQueue>();
    private readonly ListLogger<RequestPasswordResetCommandHandler> _logger = new();
    private readonly RequestPasswordResetCommandHandler _handler;

    public RequestPasswordResetCommandHandlerTests()
    {
        _throttle.TryAcquire(Arg.Any<string>()).Returns(true);
        _accountService.CreatePasswordResetTokenAsync(Email, Arg.Any<CancellationToken>())
            .Returns(new PasswordResetToken(UserId, Email, Token));
        _linkBuilder.PasswordResetLink(UserId, Token).Returns(Link);

        _handler = new RequestPasswordResetCommandHandler(_accountService, _throttle, _linkBuilder, _queue, _logger);
    }

    [Fact]
    public async Task Known_email_queues_one_reset_email_with_the_link_for_the_user()
    {
        await HandleAsync(Email);

        var call = Assert.Single(_queue.ReceivedCalls());
        Assert.Equal(UserId, call.GetArguments()[0]);
        var message = Assert.IsType<EmailMessage>(call.GetArguments()[1]);
        Assert.Equal(Email, message.To);
        Assert.Equal(PasswordResetEmail.Subject, message.Subject);
        Assert.Contains(Link.AbsoluteUri, message.PlainTextBody, StringComparison.Ordinal);
        _throttle.Received(1).TryAcquire(Email);
    }

    [Fact]
    public async Task Email_goes_to_the_address_stored_on_the_account_not_the_typed_one()
    {
        // The long s (U+017F) upper-cases to "S", so Identity's normalizer matches this look-alike to provider@site.com.
        const string typed = "provider@\u017Fite.com";
        const string stored = "provider@site.com";
        _accountService.CreatePasswordResetTokenAsync(typed, Arg.Any<CancellationToken>())
            .Returns(new PasswordResetToken(UserId, stored, Token));

        await HandleAsync(typed);

        var message = Assert.IsType<EmailMessage>(Assert.Single(_queue.ReceivedCalls()).GetArguments()[1]);
        Assert.Equal(stored, message.To);
    }

    [Fact]
    public void Token_ToString_has_no_email_or_token()
    {
        var text = new PasswordResetToken(UserId, Email, Token).ToString();

        Assert.DoesNotContain(Email, text, StringComparison.Ordinal);
        Assert.DoesNotContain(Token, text, StringComparison.Ordinal);
    }

    [Fact]
    public async Task Email_is_trimmed()
    {
        await HandleAsync("  provider@example.com ");

        await _accountService.Received(1).CreatePasswordResetTokenAsync(Email, Arg.Any<CancellationToken>());
        _queue.ReceivedWithAnyArgs(1).Enqueue(default, default!);
    }

    [Fact]
    public async Task Unknown_email_queues_nothing()
    {
        _accountService.CreatePasswordResetTokenAsync(Arg.Any<string>(), Arg.Any<CancellationToken>())
            .Returns((PasswordResetToken?)null);

        await HandleAsync(Email);

        _queue.DidNotReceiveWithAnyArgs().Enqueue(default, default!);
        _linkBuilder.DidNotReceiveWithAnyArgs().PasswordResetLink(default, default!);
    }

    [Fact]
    public async Task Throttled_address_creates_no_token_and_queues_nothing_without_saying_so()
    {
        _throttle.TryAcquire(Arg.Any<string>()).Returns(false);

        // Returns normally, like every other case: the caller answers 202 either way (silent limit).
        await HandleAsync(Email);

        await _accountService.DidNotReceiveWithAnyArgs().CreatePasswordResetTokenAsync(default!, default);
        _queue.DidNotReceiveWithAnyArgs().Enqueue(default, default!);
        Assert.DoesNotContain(Email, _logger.Text, StringComparison.Ordinal);
    }

    [Fact]
    public async Task Throttle_is_taken_before_the_lookup_so_unknown_emails_use_it_too()
    {
        _accountService.CreatePasswordResetTokenAsync(Arg.Any<string>(), Arg.Any<CancellationToken>())
            .Returns((PasswordResetToken?)null);

        await HandleAsync(Email);

        Received.InOrder(() =>
        {
            _throttle.TryAcquire(Email);
            _accountService.CreatePasswordResetTokenAsync(Email, Arg.Any<CancellationToken>());
        });
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData("not-an-email")]
    [InlineData("Name <provider@example.com>")]
    public async Task Invalid_email_looks_nothing_up_and_queues_nothing(string email)
    {
        await HandleAsync(email);

        _throttle.DidNotReceiveWithAnyArgs().TryAcquire(default!);
        await _accountService.DidNotReceiveWithAnyArgs().CreatePasswordResetTokenAsync(default!, default);
        _queue.DidNotReceiveWithAnyArgs().Enqueue(default, default!);
    }

    [Fact]
    public async Task Missing_email_is_handled_like_an_invalid_one()
    {
        await _handler.HandleAsync(new RequestPasswordResetCommand(null!), CancellationToken.None);

        _queue.DidNotReceiveWithAnyArgs().Enqueue(default, default!);
    }

    [Fact]
    public void Command_ToString_does_not_contain_the_email()
    {
        Assert.DoesNotContain(Email, new RequestPasswordResetCommand(Email).ToString(), StringComparison.Ordinal);
    }

    private Task HandleAsync(string email) =>
        _handler.HandleAsync(new RequestPasswordResetCommand(email), CancellationToken.None);
}