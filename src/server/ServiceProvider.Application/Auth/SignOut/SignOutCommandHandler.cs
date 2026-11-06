using ServiceProvider.Application.Auth.Sessions;

namespace ServiceProvider.Application.Auth.SignOut;

/// <summary>
/// Ends the session on this device: revokes the family (one sign-in) of the refresh token the client sends,
/// so that token and every token rotated from it stop working (Design Note 1.3-T6, decisions 1 and 2).
/// </summary>
/// <remarks>
/// Returns nothing: a valid, unknown, expired, used or revoked token all end the same way, so the answer reveals
/// nothing and signing out twice is fine.
/// </remarks>
public sealed class SignOutCommandHandler(IRefreshTokenStore store, TimeProvider timeProvider)
{
    public async Task HandleAsync(SignOutCommand command, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(command);

        // No issued token can match an empty or oversized one: no database call.
        if (!RefreshTokenRedeemer.IsWellFormed(command.RefreshToken))
        {
            return;
        }

        var stored = await store.FindAsync(command.RefreshToken, cancellationToken);
        if (stored is null)
        {
            return;
        }

        // In any state, not only while valid: if another tab has just rotated this token, revoking the family
        // still stops the new one. A used token can only belong to this sign-in, so other devices are untouched.
        await store.RevokeFamilyAsync(
            stored.FamilyId, timeProvider.GetUtcNow(), RefreshTokenRevocationReason.SignOut, cancellationToken);
    }
}