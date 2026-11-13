using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

using ServiceProvider.Application.Email;

namespace ServiceProvider.Application.Auth.PasswordReset;

/// <summary>
/// Queues a password reset link for the account with the email (Story 1.4), or says that no account has this email, so
/// the screen can offer to create one (client decision 2026-11-12, Design Note 1.4-T5).
/// </summary>
/// <remarks>
/// Only the send is queued, so the response does not depend on the mail server (Design Note 1.4-T1, decision 6).
/// </remarks>
public sealed partial class RequestPasswordResetCommandHandler(
    IAccountService accountService,
    [FromKeyedServices(RequestPasswordResetCommandHandler.ThrottleKey)] IResendThrottle throttle,
    IClientLinkBuilder linkBuilder,
    IPasswordResetEmailQueue emailQueue,
    ILogger<RequestPasswordResetCommandHandler> logger)
{
    /// <summary>
    /// The service key of the one-email-per-address throttle for reset emails. Its own slots, not shared with
    /// confirmation emails, so one kind of email never holds back the other.
    /// </summary>
    public const string ThrottleKey = "password-reset";

    public async Task<RequestPasswordResetResult> HandleAsync(RequestPasswordResetCommand command, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(command);

        var email = command.Email?.Trim() ?? string.Empty;

        // No account can have such an email; the screen checks the format first. Nothing is looked up.
        if (!EmailAddressRules.IsValid(email))
        {
            return RequestPasswordResetResult.AccountNotFound;
        }

        var token = await accountService.CreatePasswordResetTokenAsync(email, cancellationToken);
        if (token is null)
        {
            return RequestPasswordResetResult.AccountNotFound;
        }

        // After the lookup, so only registered addresses use the limit and an unknown email always gets its answer.
        // Creating a token changes nothing (no write, no new stamp), so a throttled one is simply dropped. Silent: the
        // answer is the same as for a sent email.
        if (!throttle.TryAcquire(email))
        {
            LogThrottled(logger);
            return RequestPasswordResetResult.Accepted;
        }

        // To the address stored on the account, never the typed one: a look-alike (e.g. with U+017F 'ſ') that the
        // lookup normalizes to this account must not receive its link.
        var link = linkBuilder.PasswordResetLink(token.UserId, token.Token);
        emailQueue.Enqueue(token.UserId, PasswordResetEmail.Create(token.Email, link));
        return RequestPasswordResetResult.Accepted;
    }

    [LoggerMessage(Level = LogLevel.Information, Message = "Password reset email not sent: one was already sent to this address recently.")]
    private static partial void LogThrottled(ILogger logger);
}