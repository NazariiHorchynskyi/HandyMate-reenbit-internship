using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

using ServiceProvider.Application.Email;

namespace ServiceProvider.Application.Auth.PasswordReset;

/// <summary>
/// Queues a password reset link for the account with the email, if there is one (Story 1.4). Returns nothing: the caller
/// answers the same way for a known, unknown or throttled email, so no response shows which emails are registered (D6).
/// </summary>
/// <remarks>
/// The lookup and the token run inside the request for every email; only the send is queued, because it is the slow
/// part (Design Note 1.4-T1, section 1 and decision 6).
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

    public async Task HandleAsync(RequestPasswordResetCommand command, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(command);

        var email = command.Email?.Trim() ?? string.Empty;

        // No account can have such an email; the screen checks the format first. Nothing is looked up.
        if (!EmailAddressRules.IsValid(email))
        {
            return;
        }

        // Before the lookup, so the limit applies to every address, registered or not, and reveals nothing (silent).
        if (!throttle.TryAcquire(email))
        {
            LogThrottled(logger);
            return;
        }

        var token = await accountService.CreatePasswordResetTokenAsync(email, cancellationToken);
        if (token is null)
        {
            return;
        }

        // To the address stored on the account, never the typed one: a look-alike (e.g. with U+017F 'ſ') that the
        // lookup normalizes to this account must not receive its link.
        var link = linkBuilder.PasswordResetLink(token.UserId, token.Token);
        emailQueue.Enqueue(token.UserId, PasswordResetEmail.Create(token.Email, link));
    }

    [LoggerMessage(Level = LogLevel.Information, Message = "Password reset email not sent: one was already sent to this address recently.")]
    private static partial void LogThrottled(ILogger logger);
}