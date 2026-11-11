namespace ServiceProvider.Application.Auth;

/// <summary>Creates and checks email confirmation tokens (implemented with ASP.NET Core Identity in Infrastructure).</summary>
public interface IEmailConfirmationService
{
    /// <summary>
    /// Creates a confirmation token for the account with this email, or returns null when there is nothing to confirm:
    /// no such account, or the email is already confirmed.
    /// </summary>
    Task<ConfirmationToken?> CreateTokenAsync(string email, CancellationToken cancellationToken);

    /// <summary>
    /// Confirms the email of the user. Returns true when the email is confirmed afterwards (also when it already was),
    /// false when the user does not exist, the token is wrong or expired, or the change could not be saved.
    /// </summary>
    Task<bool> ConfirmAsync(Guid userId, string token, CancellationToken cancellationToken);
}

/// <param name="UserId">The user the token belongs to; it goes into the link next to the token.</param>
/// <param name="Token">The opaque token. A secret: never logged.</param>
public sealed record ConfirmationToken(Guid UserId, string Token)
{
    // The token must never end up in logs through the record's generated ToString.
    public override string ToString() => $"{nameof(ConfirmationToken)} {{ UserId = {UserId} }}";
}