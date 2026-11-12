namespace ServiceProvider.Application.Auth.PasswordReset;

/// <param name="UserId">The user id from the link, as received (it may not be a valid id).</param>
/// <param name="Token">The token from the link. A secret: never logged.</param>
public sealed record CheckResetLinkCommand(string UserId, string Token)
{
    // The token must never end up in logs through the record's generated ToString.
    public override string ToString() => nameof(CheckResetLinkCommand);
}