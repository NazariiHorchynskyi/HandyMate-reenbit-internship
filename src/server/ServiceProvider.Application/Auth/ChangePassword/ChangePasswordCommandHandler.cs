using Microsoft.Extensions.Logging;

using ServiceProvider.Application.Auth.PasswordReset;
using ServiceProvider.Application.Auth.Sessions;
using ServiceProvider.Application.Email;
using ServiceProvider.Application.Persistence;

namespace ServiceProvider.Application.Auth.ChangePassword;

/// <summary>
/// Changes the password of the signed-in user (Story 1.9, Design Note 1.9-T1). The current password is checked; on
/// success every session ends (all refresh tokens of the user are revoked) and this device gets a new one, as after a
/// reset (decision 1). After the change is saved, the "Your password was changed" email is queued to the stored address
/// (decision 4).
/// </summary>
public sealed partial class ChangePasswordCommandHandler(
    IAccountService accountService,
    IRefreshTokenStore refreshTokenStore,
    ISessionIssuer sessionIssuer,
    IUnitOfWork unitOfWork,
    TimeProvider timeProvider,
    IClientLinkBuilder linkBuilder,
    IPasswordResetEmailQueue emailQueue,
    ILogger<ChangePasswordCommandHandler> logger)
{
    public async Task<ChangePasswordOutcome> HandleAsync(ChangePasswordCommand command, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(command);

        // Every field error at once, before the transaction: a typo costs no database round trip.
        var errors = Validate(command);
        if (errors.Count > 0)
        {
            return ChangePasswordOutcome.Invalid(errors);
        }

        // One transaction: the new password, the revoked refresh tokens and the new session are saved together, so a
        // database error in between cannot leave old sessions alive after the password changed.
        var (outcome, storedEmail) = await unitOfWork.ExecuteInTransactionAsync(
            token => ChangeAsync(command, token),
            cancellationToken);

        if (outcome.Succeeded)
        {
            LogPasswordChanged(logger, command.UserId);

            // Only here, after the commit: a failed or rolled-back change never sends the notice. Enqueue never throws,
            // so the answer stays 200 whatever happens to the email.
            if (storedEmail is null)
            {
                LogNoticeSkipped(logger, command.UserId);
            }
            else
            {
                emailQueue.Enqueue(command.UserId, PasswordChangedEmail.Create(storedEmail, linkBuilder.ForgotPasswordLink()));
            }
        }

        return outcome;
    }

    private static List<ChangePasswordFieldError> Validate(ChangePasswordCommand command)
    {
        var errors = new List<ChangePasswordFieldError>();

        // An empty current password cannot be right, and neither can one longer than any password the policy allows:
        // the same code as a wrong one, and no hashing of a huge value.
        if (string.IsNullOrEmpty(command.CurrentPassword) || command.CurrentPassword.Length > PasswordPolicy.MaxLength)
        {
            errors.Add(new ChangePasswordFieldError(nameof(ChangePasswordCommand.CurrentPassword), AuthErrorCodes.CurrentPasswordWrong));
        }

        // One error per field: a weak new password is too weak, whether or not it equals the current one.
        if (!PasswordPolicy.IsSatisfiedBy(command.NewPassword))
        {
            errors.Add(new ChangePasswordFieldError(nameof(ChangePasswordCommand.NewPassword), AuthErrorCodes.PasswordTooWeak));
        }
        else if (string.Equals(command.NewPassword, command.CurrentPassword, StringComparison.Ordinal))
        {
            errors.Add(new ChangePasswordFieldError(nameof(ChangePasswordCommand.NewPassword), AuthErrorCodes.PasswordUnchanged));
        }

        return errors;
    }

    private async Task<(ChangePasswordOutcome Outcome, string? StoredEmail)> ChangeAsync(
        ChangePasswordCommand command,
        CancellationToken cancellationToken)
    {
        var result = await accountService.ChangePasswordAsync(
            command.UserId,
            command.CurrentPassword,
            command.NewPassword,
            cancellationToken);
        switch (result)
        {
            case ChangePasswordResult.Changed:
                break;
            case ChangePasswordResult.WrongCurrentPassword:
                return (ChangePasswordOutcome.WrongCurrentPassword(), null);
            case ChangePasswordResult.PasswordRejected:
                return (ChangePasswordOutcome.PasswordTooWeak(), null);
            case ChangePasswordResult.UserNotFound:
                return (ChangePasswordOutcome.UnknownUser(), null);
            default:
                throw new InvalidOperationException($"Unknown {nameof(ChangePasswordResult)}: {result}.");
        }

        // Before the new session is issued, so only the new refresh token survives: other devices reach at their
        // next refresh, and other tabs of this device pick up the new token from storage.
        await refreshTokenStore.RevokeAllAsync(command.UserId, timeProvider.GetUtcNow(), cancellationToken);

        // A new sign-in: a new token family. The Provider is the one from the access token.
        var session = await sessionIssuer.IssueAsync(command.UserId, command.ProviderId, familyId: null, cancellationToken);

        // Read here, not after the commit: a database error now rolls the change back, instead of answering 500 for a
        // password that is already changed.
        var account = await accountService.FindEmailAsync(command.UserId, cancellationToken);
        return (ChangePasswordOutcome.Success(session), account?.Email);
    }

    // Only the user id: never the email or a password.
    [LoggerMessage(Level = LogLevel.Information, Message = "Password changed for user {UserId}; every refresh token of the user is revoked.")]
    private static partial void LogPasswordChanged(ILogger logger, Guid userId);

    // Not expected: the user was just found. Only the user id.
    [LoggerMessage(Level = LogLevel.Warning, Message = "Password changed email for user {UserId} not sent: the account has no email address.")]
    private static partial void LogNoticeSkipped(ILogger logger, Guid userId);
}