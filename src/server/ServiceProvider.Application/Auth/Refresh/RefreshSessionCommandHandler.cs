using ServiceProvider.Application.Auth.Sessions;
using ServiceProvider.Application.Persistence;

namespace ServiceProvider.Application.Auth.Refresh;

/// <summary>Exchanges a refresh token for a new pair (rotation, Design Note 1.3-T2).</summary>
public sealed class RefreshSessionCommandHandler(
    RefreshTokenRedeemer redeemer,
    IAccountService accountService,
    ISessionIssuer sessionIssuer,
    IUnitOfWork unitOfWork)
{
    public Task<AuthSessionResult> HandleAsync(RefreshSessionCommand command, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(command);

        // Checked before the transaction, so a missing or oversized token costs no database round trip.
        if (!RefreshTokenRedeemer.IsWellFormed(command.RefreshToken))
        {
            return Task.FromResult(AuthSessionResult.Failure(AuthErrorCodes.RefreshTokenInvalid));
        }

        // One transaction: marking the old token used and saving the new one succeed or fail together,
        // so a database error in between cannot leave the user without a valid token.
        return unitOfWork.ExecuteInTransactionAsync(
            token => RefreshAsync(command.RefreshToken, token),
            cancellationToken);
    }

    private async Task<AuthSessionResult> RefreshAsync(string refreshToken, CancellationToken cancellationToken)
    {
        var redemption = await redeemer.RedeemAsync(refreshToken, cancellationToken);
        if (!redemption.Succeeded)
        {
            // Unknown, expired, revoked and reused tokens all get the same code; reuse has already revoked
            // the family, and that write is committed with the transaction.
            return AuthSessionResult.Failure(AuthErrorCodes.RefreshTokenInvalid);
        }

        var providerId = await accountService.FindProviderIdAsync(redemption.UserId, cancellationToken);
        if (providerId is null)
        {
            return AuthSessionResult.Failure(AuthErrorCodes.RefreshTokenInvalid);
        }

        // Same family: reuse of any older token of this sign-in revokes the new tokens too.
        var session = await sessionIssuer.IssueAsync(
            redemption.UserId, providerId.Value, redemption.FamilyId, cancellationToken);
        return AuthSessionResult.Success(session);
    }
}