namespace ServiceProvider.Application.Auth.PasswordReset;

/// <summary>
/// Tells whether a reset link still works, so the page can show "expired" as soon as it opens (Story 1.4).
/// Changes nothing.
/// </summary>
public sealed class CheckResetLinkCommandHandler(IAccountService accountService)
{
    /// <returns>True when the link can still set a new password.</returns>
    public async Task<bool> HandleAsync(CheckResetLinkCommand command, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(command);

        if (!ResetLink.TryParse(command.UserId, command.Token, out var userId))
        {
            return false;
        }

        return await accountService.IsPasswordResetTokenValidAsync(userId, command.Token, cancellationToken);
    }
}

/// <summary>What a reset link must look like before anything is looked up.</summary>
internal static class ResetLink
{
    /// <summary>
    /// A link that was cut or edited is the same failure as an expired one: the user can only request a new link.
    /// </summary>
    public static bool TryParse(string? userIdText, string? token, out Guid userId) =>
        Guid.TryParse(userIdText, out userId) && userId != Guid.Empty && !string.IsNullOrWhiteSpace(token);
}