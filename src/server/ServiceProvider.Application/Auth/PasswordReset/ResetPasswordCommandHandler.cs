using Microsoft.Extensions.Logging;

using ServiceProvider.Application.Auth.Sessions;
using ServiceProvider.Application.Email;
using ServiceProvider.Application.Persistence;

namespace ServiceProvider.Application.Auth.PasswordReset;

/// <summary>
/// Sets a new password from a reset link and signs the user in (Story 1.4). Every other session ends: all refresh
/// tokens of the user are revoked before the new session is issued (Design Note 1.4-T1, decision 3). After the reset
/// is saved, the "Your password was changed" email is queued to the stored address (Design Note 1.4-T3).
/// </summary>
public sealed partial class ResetPasswordCommandHandler(
    IAccountService accountService,
    IRefreshTokenStore refreshTokenStore,
    ISessionIssuer sessionIssuer,
    IUnitOfWork unitOfWork,
    TimeProvider timeProvider,
    IClientLinkBuilder linkBuilder,
    IPasswordResetEmailQueue emailQueue,
    ILogger<ResetPasswordCommandHandler> logger)
{
    public async Task<ResetPasswordOutcome> HandleAsync(ResetPasswordCommand command, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(command);

        // Checked before the transaction, so a cut link or a weak password costs no database round trip.
        if (!ResetLink.TryParse(command.UserId, command.Token, out var userId))
        {
            return ResetPasswordOutcome.LinkInvalid();
        }

        if (!PasswordPolicy.IsSatisfiedBy(command.NewPassword))
        {
            return ResetPasswordOutcome.PasswordTooWeak();
        }

        // One transaction: the new password, the revoked refresh tokens and the new session are saved together,
        // so a database error in between cannot leave old sessions alive after the password changed.
        var (outcome, storedEmail) = await unitOfWork.ExecuteInTransactionAsync(
            token => ResetAsync(userId, command.Token, command.NewPassword, token),
            cancellationToken);

        if (outcome.Succeeded)
        {
            LogPasswordReset(logger, userId);

            // Only here, after the commit: a failed or rolled-back reset never sends the notice. Enqueue never throws,
            // so the answer stays 200 whatever happens to the email.
            if (storedEmail is null)
            {
                LogNoticeSkipped(logger, userId);
            }
            else
            {
                emailQueue.Enqueue(userId, PasswordChangedEmail.Create(storedEmail, linkBuilder.ForgotPasswordLink()));
            }
        }

        return outcome;
    }

    private async Task<(ResetPasswordOutcome Outcome, string? StoredEmail)> ResetAsync(
        Guid userId,
        string token,
        string newPassword,
        CancellationToken cancellationToken)
    {
        // The request is anonymous, so there is no current Provider: the only allowed way to read the Provider id
        // (Provider isolation, Design Note 1.4-T1 risk 10). A user without one is an unknown user: the same code.
        var providerId = await accountService.FindProviderIdAsync(userId, cancellationToken);
        if (providerId is null)
        {
            return (ResetPasswordOutcome.LinkInvalid(), null);
        }

        var result = await accountService.ResetPasswordAsync(userId, token, newPassword, cancellationToken);
        switch (result)
        {
            case ResetPasswordResult.Reset:
                break;
            case ResetPasswordResult.LinkInvalid:
                return (ResetPasswordOutcome.LinkInvalid(), null);
            case ResetPasswordResult.PasswordRejected:
                return (ResetPasswordOutcome.PasswordTooWeak(), null);
            default:
                throw new InvalidOperationException($"Unknown {nameof(ResetPasswordResult)}: {result}.");
        }

        // Before the new session is issued, so only the new refresh token survives: other devices reach P-01 at
        // their next refresh.
        await refreshTokenStore.RevokeAllAsync(userId, timeProvider.GetUtcNow(), cancellationToken);

        // A new sign-in: a new token family.
        var session = await sessionIssuer.IssueAsync(userId, providerId.Value, familyId: null, cancellationToken);

        // Read here, not after the commit: a database error now rolls the reset back, instead of answering 500 for a
        // password that is already changed. The address stored on the account, never the one typed on Forgot password.
        var account = await accountService.FindEmailAsync(userId, cancellationToken);
        return (ResetPasswordOutcome.Success(session), account?.Email);
    }

    // Only the user id: never the email, the token or the password.
    [LoggerMessage(Level = LogLevel.Information, Message = "Password reset for user {UserId}; every other session is signed out.")]
    private static partial void LogPasswordReset(ILogger logger, Guid userId);

    // Not expected: the user was just found. Only the user id.
    [LoggerMessage(Level = LogLevel.Warning, Message = "Password changed email for user {UserId} not sent: the account has no email address.")]
    private static partial void LogNoticeSkipped(ILogger logger, Guid userId);
}