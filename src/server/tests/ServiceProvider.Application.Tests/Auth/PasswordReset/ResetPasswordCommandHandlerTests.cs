using NSubstitute;

using ServiceProvider.Application.Auth;
using ServiceProvider.Application.Auth.PasswordReset;
using ServiceProvider.Application.Auth.Sessions;
using ServiceProvider.Application.Email;
using ServiceProvider.Application.Persistence;

namespace ServiceProvider.Application.Tests.Auth.PasswordReset;

public sealed class ResetPasswordCommandHandlerTests
{
    private const string Token = "secret+token/value==";
    private const string NewPassword = "NewPassword1";
    private const string StoredEmail = "provider@example.com";

    private static readonly DateTimeOffset UtcNow = new(2026, 11, 10, 12, 0, 0, TimeSpan.Zero);
    private static readonly Guid UserId = Guid.Parse("0192f3a4-7c1e-7b52-9d6a-3f5e8a1b2c4d");
    private static readonly Guid ProviderId = Guid.Parse("0192f3a4-7c1e-7b52-9d6a-3f5e8a1b2c4e");
    private static readonly Uri ForgotPasswordLink = new("https://app.example.com/reset-password");
    private static readonly AuthSession Session = new("access", UtcNow.AddHours(1), "refresh", UtcNow.AddDays(7));

    private readonly IAccountService _accountService = Substitute.For<IAccountService>();
    private readonly IRefreshTokenStore _refreshTokenStore = Substitute.For<IRefreshTokenStore>();
    private readonly ISessionIssuer _sessionIssuer = Substitute.For<ISessionIssuer>();
    private readonly CountingUnitOfWork _unitOfWork = new();
    private readonly IClientLinkBuilder _linkBuilder = Substitute.For<IClientLinkBuilder>();
    private readonly RecordingEmailQueue _emailQueue;
    private readonly ListLogger<ResetPasswordCommandHandler> _logger = new();
    private readonly ResetPasswordCommandHandler _handler;

    public ResetPasswordCommandHandlerTests()
    {
        _accountService.FindProviderIdAsync(UserId, Arg.Any<CancellationToken>()).Returns(ProviderId);
        _accountService.ResetPasswordAsync(UserId, Token, NewPassword, Arg.Any<CancellationToken>())
            .Returns(ResetPasswordResult.Reset);
        _sessionIssuer
            .IssueAsync(Arg.Any<Guid>(), Arg.Any<Guid>(), Arg.Any<Guid?>(), Arg.Any<CancellationToken>())
            .Returns(Session);
        _accountService.FindEmailAsync(UserId, Arg.Any<CancellationToken>())
            .Returns(new AccountEmail(StoredEmail, EmailConfirmed: true))
            .AndDoes(_ => _unitOfWork.FindEmailCallsInTransaction.Add(_unitOfWork.InTransaction));
        _linkBuilder.ForgotPasswordLink().Returns(ForgotPasswordLink);
        _emailQueue = new RecordingEmailQueue(_unitOfWork);

        _handler = new ResetPasswordCommandHandler(
            _accountService,
            _refreshTokenStore,
            _sessionIssuer,
            _unitOfWork,
            new FixedTimeProvider(UtcNow),
            _linkBuilder,
            _emailQueue,
            _logger);
    }

    [Fact]
    public async Task Valid_link_and_password_reset_the_password_and_sign_the_user_in_with_a_new_family()
    {
        var outcome = await HandleAsync(UserId.ToString(), Token, NewPassword);

        Assert.True(outcome.Succeeded);
        Assert.Same(Session, outcome.Session);
        Assert.Null(outcome.ErrorCode);
        Assert.Equal(1, _unitOfWork.Transactions);
        await _sessionIssuer.Received(1).IssueAsync(UserId, ProviderId, null, Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task Every_refresh_token_is_revoked_after_the_reset_and_before_the_new_session_is_issued()
    {
        await HandleAsync(UserId.ToString(), Token, NewPassword);

        // Revoking after issuing would revoke the new session's token too.
        Received.InOrder(() =>
        {
            _accountService.ResetPasswordAsync(UserId, Token, NewPassword, Arg.Any<CancellationToken>());
            _refreshTokenStore.RevokeAllAsync(UserId, UtcNow, Arg.Any<CancellationToken>());
            _sessionIssuer.IssueAsync(UserId, ProviderId, null, Arg.Any<CancellationToken>());
        });
    }

    [Theory]
    [InlineData("")]
    [InlineData("short1A")]
    [InlineData("nocapital1")]
    [InlineData("NoDigitHere")]
    public async Task Weak_password_returns_the_sign_up_field_code_on_new_password_without_a_database_call(string password)
    {
        var outcome = await HandleAsync(UserId.ToString(), Token, password);

        Assert.False(outcome.Succeeded);
        Assert.Equal(AuthErrorCodes.PasswordTooWeak, outcome.ErrorCode);
        Assert.Equal(nameof(ResetPasswordCommand.NewPassword), outcome.Field);
        Assert.Equal(0, _unitOfWork.Transactions);
        await _accountService.DidNotReceiveWithAnyArgs().ResetPasswordAsync(default, default!, default!, default);
        Assert.Empty(_emailQueue.Queued);
    }

    [Fact]
    public async Task Too_long_password_is_too_weak()
    {
        var outcome = await HandleAsync(UserId.ToString(), Token, "A1" + new string('a', PasswordPolicy.MaxLength));

        Assert.Equal(AuthErrorCodes.PasswordTooWeak, outcome.ErrorCode);
    }

    [Theory]
    [InlineData("not-a-guid", Token)]
    [InlineData("00000000-0000-0000-0000-000000000000", Token)]
    [InlineData("0192f3a4-7c1e-7b52-9d6a-3f5e8a1b2c4d", "")]
    public async Task Malformed_link_returns_reset_link_invalid_without_a_database_call(string userId, string token)
    {
        var outcome = await HandleAsync(userId, token, NewPassword);

        Assert.Equal(AuthErrorCodes.ResetLinkInvalid, outcome.ErrorCode);
        Assert.Null(outcome.Field);
        Assert.Equal(0, _unitOfWork.Transactions);
        Assert.Empty(_emailQueue.Queued);
    }

    [Fact]
    public async Task Invalid_expired_or_used_link_returns_reset_link_invalid_and_revokes_nothing()
    {
        _accountService.ResetPasswordAsync(UserId, Token, NewPassword, Arg.Any<CancellationToken>())
            .Returns(ResetPasswordResult.LinkInvalid);

        var outcome = await HandleAsync(UserId.ToString(), Token, NewPassword);

        Assert.Equal(AuthErrorCodes.ResetLinkInvalid, outcome.ErrorCode);
        Assert.Null(outcome.Field);
        await _refreshTokenStore.DidNotReceiveWithAnyArgs().RevokeAllAsync(default, default, default);
        await _sessionIssuer.DidNotReceiveWithAnyArgs().IssueAsync(default, default, default, default);
        Assert.Empty(_emailQueue.Queued);
    }

    [Fact]
    public async Task Unknown_user_returns_reset_link_invalid_and_changes_nothing()
    {
        _accountService.FindProviderIdAsync(UserId, Arg.Any<CancellationToken>()).Returns((Guid?)null);

        var outcome = await HandleAsync(UserId.ToString(), Token, NewPassword);

        Assert.Equal(AuthErrorCodes.ResetLinkInvalid, outcome.ErrorCode);
        await _accountService.DidNotReceiveWithAnyArgs().ResetPasswordAsync(default, default!, default!, default);
        await _refreshTokenStore.DidNotReceiveWithAnyArgs().RevokeAllAsync(default, default, default);
        Assert.Empty(_emailQueue.Queued);
    }

    [Fact]
    public async Task Password_rejected_by_Identity_returns_the_field_code()
    {
        _accountService.ResetPasswordAsync(UserId, Token, NewPassword, Arg.Any<CancellationToken>())
            .Returns(ResetPasswordResult.PasswordRejected);

        var outcome = await HandleAsync(UserId.ToString(), Token, NewPassword);

        Assert.Equal(AuthErrorCodes.PasswordTooWeak, outcome.ErrorCode);
        Assert.Equal(nameof(ResetPasswordCommand.NewPassword), outcome.Field);
        await _refreshTokenStore.DidNotReceiveWithAnyArgs().RevokeAllAsync(default, default, default);
        Assert.Empty(_emailQueue.Queued);
    }

    [Fact]
    public async Task Successful_reset_queues_the_changed_email_to_the_stored_address_after_the_commit()
    {
        var outcome = await HandleAsync(UserId.ToString(), Token, NewPassword);

        Assert.True(outcome.Succeeded);
        var queued = Assert.Single(_emailQueue.Queued);
        Assert.Equal(UserId, queued.UserId);
        Assert.Equal(StoredEmail, queued.Message.To);
        Assert.Equal(PasswordChangedEmail.Subject, queued.Message.Subject);
        Assert.Contains(ForgotPasswordLink.AbsoluteUri, queued.Message.PlainTextBody, StringComparison.Ordinal);
        Assert.False(queued.InTransaction, "The notice must be queued only after the transaction has committed.");
    }

    [Fact]
    public async Task Stored_address_is_read_inside_the_transaction()
    {
        await HandleAsync(UserId.ToString(), Token, NewPassword);

        Assert.Equal([true], _unitOfWork.FindEmailCallsInTransaction);
    }

    [Fact]
    public async Task Failed_transaction_queues_nothing()
    {
        _sessionIssuer
            .IssueAsync(Arg.Any<Guid>(), Arg.Any<Guid>(), Arg.Any<Guid?>(), Arg.Any<CancellationToken>())
            .Returns<AuthSession>(_ => throw new InvalidOperationException("database error"));

        await Assert.ThrowsAsync<InvalidOperationException>(() => HandleAsync(UserId.ToString(), Token, NewPassword));

        Assert.Empty(_emailQueue.Queued);
    }

    [Fact]
    public async Task Account_without_an_address_still_resets_queues_nothing_and_logs_only_the_user_id()
    {
        _accountService.FindEmailAsync(UserId, Arg.Any<CancellationToken>()).Returns((AccountEmail?)null);

        var outcome = await HandleAsync(UserId.ToString(), Token, NewPassword);

        Assert.True(outcome.Succeeded);
        Assert.Empty(_emailQueue.Queued);
        Assert.Contains(_logger.Messages, message =>
            message.Contains("not sent", StringComparison.Ordinal) && message.Contains(UserId.ToString(), StringComparison.Ordinal));
    }

    [Fact]
    public async Task Logs_contain_only_the_user_id()
    {
        await HandleAsync(UserId.ToString(), Token, NewPassword);

        Assert.Contains(UserId.ToString(), _logger.Text, StringComparison.Ordinal);
        Assert.DoesNotContain(Token, _logger.Text, StringComparison.Ordinal);
        Assert.DoesNotContain(NewPassword, _logger.Text, StringComparison.Ordinal);
        Assert.DoesNotContain(StoredEmail, _logger.Text, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain(ForgotPasswordLink.AbsoluteUri, _logger.Text, StringComparison.Ordinal);
    }

    [Fact]
    public void Command_ToString_does_not_contain_the_token_or_the_password()
    {
        var text = new ResetPasswordCommand(UserId.ToString(), Token, NewPassword).ToString();

        Assert.DoesNotContain(Token, text, StringComparison.Ordinal);
        Assert.DoesNotContain(NewPassword, text, StringComparison.Ordinal);
    }

    private Task<ResetPasswordOutcome> HandleAsync(string userId, string token, string password) =>
        _handler.HandleAsync(new ResetPasswordCommand(userId, token, password), CancellationToken.None);

    private sealed class CountingUnitOfWork : IUnitOfWork
    {
        public int Transactions { get; private set; }

        public bool InTransaction { get; private set; }

        /// <summary>For each <c>FindEmailAsync</c> call: whether it ran inside the transaction.</summary>
        public List<bool> FindEmailCallsInTransaction { get; } = [];

        public async Task<T> ExecuteInTransactionAsync<T>(Func<CancellationToken, Task<T>> work, CancellationToken cancellationToken)
        {
            Transactions++;
            InTransaction = true;
            try
            {
                return await work(cancellationToken);
            }
            finally
            {
                InTransaction = false;
            }
        }
    }

    private sealed class RecordingEmailQueue(CountingUnitOfWork unitOfWork) : IPasswordResetEmailQueue
    {
        public List<(Guid UserId, EmailMessage Message, bool InTransaction)> Queued { get; } = [];

        public void Enqueue(Guid userId, EmailMessage message) => Queued.Add((userId, message, unitOfWork.InTransaction));
    }
}