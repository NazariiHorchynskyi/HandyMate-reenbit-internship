using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.Logging;

using ServiceProvider.Application.Auth;

namespace ServiceProvider.Infrastructure.Identity;

/// <summary>Creates and checks email confirmation tokens with Identity's <see cref="UserManager{TUser}"/>.</summary>
/// <remarks>The token is a secret: it is never logged here.</remarks>
public sealed partial class EmailConfirmationService(
    UserManager<ApplicationUser> userManager,
    ILogger<EmailConfirmationService> logger) : IEmailConfirmationService
{
    /// <summary>
    /// The event name of a link that was refused. A burst of these right after a deploy or an idle period is how lost
    /// Data Protection keys show up: the client gets the same answer as for any wrong link, so the log is the only trace.
    /// </summary>
    public const string LinkRejectedEventName = "ConfirmationLinkRejected";

    public async Task<ConfirmationToken?> CreateTokenAsync(string email, CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();

        var user = await userManager.FindByEmailAsync(email);
        if (user is null || user.EmailConfirmed)
        {
            return null;
        }

        // A new link cancels the older ones: the security stamp is part of every token the provider creates, so a token
        // made with the old stamp stops validating. Done before the token is created, which then carries the new stamp.
        var stamp = await userManager.UpdateSecurityStampAsync(user);
        if (!stamp.Succeeded)
        {
            // No email: the old link still works, and the user can ask again.
            var codes = ErrorCodes(stamp);
            LogStampNotUpdated(logger, user.Id, codes);

            return null;
        }

        var token = await userManager.GenerateEmailConfirmationTokenAsync(user);

        return new ConfirmationToken(user.Id, token);
    }

    public async Task<bool> ConfirmAsync(Guid userId, string token, CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();

        var user = await userManager.FindByIdAsync(userId.ToString());
        if (user is null)
        {
            return false;
        }

        // Checked before ConfirmEmailAsync, never after: Identity sets EmailConfirmed on this object first and saves
        // afterwards, so after a failed save the flag would be true here although nothing was stored.
        if (user.EmailConfirmed)
        {
            return true;
        }

        var result = await userManager.ConfirmEmailAsync(user, token);
        if (!result.Succeeded)
        {
            // Wrong, changed, expired, replaced by a newer link, or signed with a key ring that no longer exists:
            // Identity says only "InvalidToken" for all of them, and so does the client. Only the user id is logged.
            var codes = ErrorCodes(result);
            LogLinkRejected(logger, userId, codes);
        }

        return result.Succeeded;
    }

    private static string ErrorCodes(IdentityResult result) =>
        string.Join(',', result.Errors.Select(error => error.Code));

    [LoggerMessage(
        EventId = 2002,
        EventName = LinkRejectedEventName,
        Level = LogLevel.Information,
        Message = "Confirmation link rejected for user {UserId} ({ErrorCodes}).")]
    private static partial void LogLinkRejected(ILogger logger, Guid userId, string errorCodes);

    [LoggerMessage(
        EventId = 2003,
        Level = LogLevel.Warning,
        Message = "The security stamp of user {UserId} could not be updated ({ErrorCodes}); no confirmation email is sent.")]
    private static partial void LogStampNotUpdated(ILogger logger, Guid userId, string errorCodes);
}