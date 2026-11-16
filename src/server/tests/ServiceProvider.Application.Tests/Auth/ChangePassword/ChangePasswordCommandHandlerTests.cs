using NSubstitute;

using ServiceProvider.Application.Auth;
using ServiceProvider.Application.Auth.ChangePassword;
using ServiceProvider.Application.Auth.PasswordReset;
using ServiceProvider.Application.Auth.Sessions;
using ServiceProvider.Application.Email;
using ServiceProvider.Application.Persistence;

namespace ServiceProvider.Application.Tests.Auth.ChangePassword;

public sealed class ChangePasswordCommandHandlerTests
{
    private const string CurrentPassword = "Password1";
    private const string NewPassword = "NewPassword2";
    private const string StoredEmail = "provider@example.com";

    private static readonly DateTimeOffset UtcNow = new(2026, 11, 16, 12, 0, 0, TimeSpan.Zero);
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
    private readonly ListLogger<ChangePasswordCommandHandler> _logger = new();
    private readonly ChangePasswordCommandHandler _handler;

    public ChangePasswordCommandHandlerTests()
    {
        _accountService.ChangePasswordAsync(UserId, CurrentPassword, NewPassword, Arg.Any<CancellationToken>())
            .Returns(ChangePasswordResult.Changed);
        _sessionIssuer
            .IssueAsync(Arg.Any<Guid>(), Arg.Any<Guid>(), Arg.Any<Guid?>(), Arg.Any<CancellationToken>())
            .Returns(Session);
        _accountService.FindEmailAsync(UserId, Arg.Any<CancellationToken>())
            .Returns(new AccountEmail(StoredEmail, EmailConfirmed: true))
            .AndDoes(_ => _unitOfWork.FindEmailCallsInTransaction.Add(_unitOfWork.InTransaction));
        _linkBuilder.ForgotPasswordLink().Returns(ForgotPasswordLink);
        _emailQueue = new RecordingEmailQueue(_unitOfWork);

        _handler = new ChangePasswordCommandHandler(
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
    public async Task Right_current_and_valid_new_password_change_it_and_give_this_device_a_new_family()
    {
        var outcome = await HandleAsync(CurrentPassword, NewPassword);

        Assert.True(outcome.Succeeded);
        Assert.Same(Session, outcome.Session);
        Assert.Empty(outcome.Errors);
        Assert.False(outcome.UserNotFound);
        Assert.Equal(1, _unitOfWork.Transactions);
        await _sessionIssuer.Received(1).IssueAsync(UserId, ProviderId, null, Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task Every_refresh_token_is_revoked_after_the_change_and_before_the_new_session_is_issued()
    {
        await HandleAsync(CurrentPassword, NewPassword);

        // Revoking after issuing would revoke the new session's token too.
        Received.InOrder(() =>
        {
            _accountService.ChangePasswordAsync(UserId, CurrentPassword, NewPassword, Arg.Any<CancellationToken>());
            _refreshTokenStore.RevokeAllAsync(UserId, UtcNow, Arg.Any<CancellationToken>());
            _sessionIssuer.IssueAsync(UserId, ProviderId, null, Arg.Any<CancellationToken>());
            _accountService.FindEmailAsync(UserId, Arg.Any<CancellationToken>());
        });
    }

    [Fact]
    public async Task Empty_current_and_weak_new_password_return_one_error_per_field_without_a_database_call()
    {
        var outcome = await HandleAsync(string.Empty, "abc");

        Assert.False(outcome.Succeeded);
        Assert.Equal(
            [
                new ChangePasswordFieldError(nameof(ChangePasswordCommand.CurrentPassword), AuthErrorCodes.CurrentPasswordWrong),
                new ChangePasswordFieldError(nameof(ChangePasswordCommand.NewPassword), AuthErrorCodes.PasswordTooWeak),
            ],
            outcome.Errors);
        AssertNothingHappened();
    }

    [Theory]
    [InlineData("")]
    [InlineData("short1A")]
    [InlineData("nocapital1")]
    [InlineData("NoDigitHere")]
    public async Task Weak_new_password_returns_the_sign_up_field_code_without_a_database_call(string password)
    {
        var outcome = await HandleAsync(CurrentPassword, password);

        var error = Assert.Single(outcome.Errors);
        Assert.Equal(nameof(ChangePasswordCommand.NewPassword), error.Field);
        Assert.Equal(AuthErrorCodes.PasswordTooWeak, error.Code);
        AssertNothingHappened();
    }

    [Fact]
    public async Task Too_long_current_password_is_wrong_without_a_database_call()
    {
        // No stored password is longer than the policy allows, so it cannot be right; it is not hashed either.
        var outcome = await HandleAsync(new string('a', PasswordPolicy.MaxLength + 1), "NewPassword2");

        var error = Assert.Single(outcome.Errors);
        Assert.Equal(nameof(ChangePasswordCommand.CurrentPassword), error.Field);
        Assert.Equal(AuthErrorCodes.CurrentPasswordWrong, error.Code);
        AssertNothingHappened();
    }

    [Fact]
    public async Task Too_long_new_password_is_too_weak()
    {
        var outcome = await HandleAsync(CurrentPassword, "A1" + new string('a', PasswordPolicy.MaxLength));

        Assert.Equal(AuthErrorCodes.PasswordTooWeak, Assert.Single(outcome.Errors).Code);
    }

    [Fact]
    public async Task New_password_equal_to_the_current_one_is_unchanged_without_a_database_call()
    {
        var outcome = await HandleAsync(CurrentPassword, CurrentPassword);

        var error = Assert.Single(outcome.Errors);
        Assert.Equal(nameof(ChangePasswordCommand.NewPassword), error.Field);
        Assert.Equal(AuthErrorCodes.PasswordUnchanged, error.Code);
        AssertNothingHappened();
    }

    [Fact]
    public async Task New_password_that_differs_only_in_case_is_a_change()
    {
        var outcome = await HandleAsync(CurrentPassword, CurrentPassword.ToUpperInvariant() + "x");

        Assert.DoesNotContain(outcome.Errors, error => error.Code == AuthErrorCodes.PasswordUnchanged);
        Assert.Equal(1, _unitOfWork.Transactions);
    }

    [Fact]
    public async Task Weak_new_password_equal_to_the_current_one_is_only_too_weak()
    {
        var outcome = await HandleAsync("weak", "weak");

        Assert.Equal(AuthErrorCodes.PasswordTooWeak, Assert.Single(outcome.Errors).Code);
    }

    [Fact]
    public async Task Wrong_current_password_returns_the_field_code_and_changes_nothing()
    {
        _accountService.ChangePasswordAsync(UserId, CurrentPassword, NewPassword, Arg.Any<CancellationToken>())
            .Returns(ChangePasswordResult.WrongCurrentPassword);

        var outcome = await HandleAsync(CurrentPassword, NewPassword);

        Assert.False(outcome.Succeeded);
        Assert.False(outcome.UserNotFound);
        var error = Assert.Single(outcome.Errors);
        Assert.Equal(nameof(ChangePasswordCommand.CurrentPassword), error.Field);
        Assert.Equal(AuthErrorCodes.CurrentPasswordWrong, error.Code);
        await _refreshTokenStore.DidNotReceiveWithAnyArgs().RevokeAllAsync(default, default, default);
        await _sessionIssuer.DidNotReceiveWithAnyArgs().IssueAsync(default, default, default, default);
        Assert.Empty(_emailQueue.Queued);
    }

    [Fact]
    public async Task Password_rejected_by_Identity_returns_too_weak_and_changes_nothing()
    {
        _accountService.ChangePasswordAsync(UserId, CurrentPassword, NewPassword, Arg.Any<CancellationToken>())
            .Returns(ChangePasswordResult.PasswordRejected);

        var outcome = await HandleAsync(CurrentPassword, NewPassword);

        var error = Assert.Single(outcome.Errors);
        Assert.Equal(nameof(ChangePasswordCommand.NewPassword), error.Field);
        Assert.Equal(AuthErrorCodes.PasswordTooWeak, error.Code);
        await _refreshTokenStore.DidNotReceiveWithAnyArgs().RevokeAllAsync(default, default, default);
        Assert.Empty(_emailQueue.Queued);
    }

    [Fact]
    public async Task Unknown_user_is_reported_and_changes_nothing()
    {
        _accountService.ChangePasswordAsync(UserId, CurrentPassword, NewPassword, Arg.Any<CancellationToken>())
            .Returns(ChangePasswordResult.UserNotFound);

        var outcome = await HandleAsync(CurrentPassword, NewPassword);

        Assert.True(outcome.UserNotFound);
        Assert.False(outcome.Succeeded);
        Assert.Empty(outcome.Errors);
        await _refreshTokenStore.DidNotReceiveWithAnyArgs().RevokeAllAsync(default, default, default);
        await _sessionIssuer.DidNotReceiveWithAnyArgs().IssueAsync(default, default, default, default);
        Assert.Empty(_emailQueue.Queued);
    }

    [Fact]
    public async Task Successful_change_queues_the_changed_email_to_the_stored_address_after_the_commit()
    {
        await HandleAsync(CurrentPassword, NewPassword);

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
        await HandleAsync(CurrentPassword, NewPassword);

        Assert.Equal([true], _unitOfWork.FindEmailCallsInTransaction);
    }

    [Fact]
    public async Task Failed_transaction_queues_nothing()
    {
        _sessionIssuer
            .IssueAsync(Arg.Any<Guid>(), Arg.Any<Guid>(), Arg.Any<Guid?>(), Arg.Any<CancellationToken>())
            .Returns<AuthSession>(_ => throw new InvalidOperationException("database error"));

        await Assert.ThrowsAsync<InvalidOperationException>(() => HandleAsync(CurrentPassword, NewPassword));

        Assert.Empty(_emailQueue.Queued);
    }

    [Fact]
    public async Task Account_without_an_address_still_changes_queues_nothing_and_logs_only_the_user_id()
    {
        _accountService.FindEmailAsync(UserId, Arg.Any<CancellationToken>()).Returns((AccountEmail?)null);

        var outcome = await HandleAsync(CurrentPassword, NewPassword);

        Assert.True(outcome.Succeeded);
        Assert.Empty(_emailQueue.Queued);
        Assert.Contains(_logger.Messages, message =>
            message.Contains("not sent", StringComparison.Ordinal) && message.Contains(UserId.ToString(), StringComparison.Ordinal));
    }

    [Fact]
    public async Task Logs_contain_only_the_user_id()
    {
        await HandleAsync(CurrentPassword, NewPassword);

        Assert.Contains(UserId.ToString(), _logger.Text, StringComparison.Ordinal);
        Assert.DoesNotContain(CurrentPassword, _logger.Text, StringComparison.Ordinal);
        Assert.DoesNotContain(NewPassword, _logger.Text, StringComparison.Ordinal);
        Assert.DoesNotContain(StoredEmail, _logger.Text, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public void Command_ToString_does_not_contain_either_password()
    {
        var text = new ChangePasswordCommand(UserId, ProviderId, CurrentPassword, NewPassword).ToString();

        Assert.DoesNotContain(CurrentPassword, text, StringComparison.Ordinal);
        Assert.DoesNotContain(NewPassword, text, StringComparison.Ordinal);
        Assert.Contains(UserId.ToString(), text, StringComparison.Ordinal);
    }

    private Task<ChangePasswordOutcome> HandleAsync(string currentPassword, string newPassword) =>
        _handler.HandleAsync(new ChangePasswordCommand(UserId, ProviderId, currentPassword, newPassword), CancellationToken.None);

    private void AssertNothingHappened()
    {
        Assert.Equal(0, _unitOfWork.Transactions);
        Assert.Empty(_accountService.ReceivedCalls());
        Assert.Empty(_refreshTokenStore.ReceivedCalls());
        Assert.Empty(_sessionIssuer.ReceivedCalls());
        Assert.Empty(_emailQueue.Queued);
    }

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