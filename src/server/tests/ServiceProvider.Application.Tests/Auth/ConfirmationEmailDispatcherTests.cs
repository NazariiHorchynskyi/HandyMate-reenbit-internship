using NSubstitute;
using NSubstitute.ExceptionExtensions;

using ServiceProvider.Application.Auth;
using ServiceProvider.Application.Email;

namespace ServiceProvider.Application.Tests.Auth;

public sealed class ConfirmationEmailDispatcherTests
{
    private const string Email = "provider@example.com";
    private const string Token = "secret+token/value==";

    private static readonly Guid UserId = Guid.Parse("0192f3a4-7c1e-7b52-9d6a-3f5e8a1b2c4d");
    private static readonly Uri Link = new("https://app.example.com/verify-email?userId=u&token=t");

    private readonly IEmailConfirmationService _confirmationService = Substitute.For<IEmailConfirmationService>();
    private readonly IResendThrottle _throttle = Substitute.For<IResendThrottle>();
    private readonly IClientLinkBuilder _linkBuilder = Substitute.For<IClientLinkBuilder>();
    private readonly IEmailSender _emailSender = Substitute.For<IEmailSender>();
    private readonly ListLogger<ConfirmationEmailDispatcher> _logger = new();
    private readonly ConfirmationEmailDispatcher _dispatcher;

    public ConfirmationEmailDispatcherTests()
    {
        _throttle.TryAcquire(Arg.Any<string>()).Returns(true);
        _confirmationService.CreateTokenAsync(Arg.Any<string>(), Arg.Any<CancellationToken>())
            .Returns(new ConfirmationToken(UserId, Token));
        _linkBuilder.EmailConfirmationLink(UserId, Token).Returns(Link);

        _dispatcher = new ConfirmationEmailDispatcher(_confirmationService, _throttle, _linkBuilder, _emailSender, _logger);
    }

    [Fact]
    public async Task SendAsync_UnconfirmedAccount_SendsOneEmailWithTheLink()
    {
        await SendAsync();

        var message = Assert.IsType<EmailMessage>(Assert.Single(_emailSender.ReceivedCalls()).GetArguments()[0]);
        Assert.Equal(Email, message.To);
        Assert.Contains(Link.AbsoluteUri, message.PlainTextBody, StringComparison.Ordinal);
        Assert.Contains("&amp;", message.HtmlBody, StringComparison.Ordinal);
        _throttle.Received(1).TryAcquire(Email);
    }

    [Fact]
    public async Task SendAsync_Throttled_SendsNothingAndDoesNotCreateAToken()
    {
        _throttle.TryAcquire(Arg.Any<string>()).Returns(false);

        await SendAsync();

        await _confirmationService.DidNotReceiveWithAnyArgs().CreateTokenAsync(default!, default);
        await _emailSender.DidNotReceiveWithAnyArgs().SendAsync(default!, default);
    }

    [Fact]
    public async Task SendAsync_NoAccountOrAlreadyConfirmed_SendsNothing()
    {
        // The service returns null for both: nothing to confirm.
        _confirmationService.CreateTokenAsync(Arg.Any<string>(), Arg.Any<CancellationToken>())
            .Returns((ConfirmationToken?)null);

        await SendAsync();

        await _emailSender.DidNotReceiveWithAnyArgs().SendAsync(default!, default);
    }

    [Theory]
    [InlineData(EmailSendFailure.Unavailable)]
    [InlineData(EmailSendFailure.Rejected)]
    public async Task SendAsync_SendFails_DoesNotThrowAndLogsNoAddressOrToken(EmailSendFailure failure)
    {
        _emailSender.SendAsync(Arg.Any<EmailMessage>(), Arg.Any<CancellationToken>())
            .ThrowsAsync(new EmailSendException(failure, "provider status 503"));

        // The caller must see the same outcome as when nothing is sent: an error only for registered emails would reveal them.
        await SendAsync();

        // Visible in the log, with the user id to find the account and the failure kind.
        Assert.Contains(UserId.ToString(), _logger.Text, StringComparison.Ordinal);
        Assert.Contains(failure.ToString(), _logger.Text, StringComparison.Ordinal);
        Assert.DoesNotContain(Email, _logger.Text, StringComparison.Ordinal);
        Assert.DoesNotContain(Token, _logger.Text, StringComparison.Ordinal);
        Assert.DoesNotContain("verify-email", _logger.Text, StringComparison.Ordinal);
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    public async Task SendAsync_BlankEmail_Throws(string email)
    {
        await Assert.ThrowsAnyAsync<ArgumentException>(() => _dispatcher.SendAsync(email, CancellationToken.None));
    }

    private Task SendAsync() => _dispatcher.SendAsync(Email, CancellationToken.None);
}