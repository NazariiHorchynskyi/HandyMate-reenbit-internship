namespace ServiceProvider.Application.Auth.ConfirmEmail;

/// <param name="UserId">The user id from the link, as received (it may not be a valid id).</param>
/// <param name="Token">The token from the link. A secret: never logged.</param>
public sealed record ConfirmEmailCommand(string UserId, string Token)
{
    // The token must never end up in logs through the record's generated ToString.
    public override string ToString() => nameof(ConfirmEmailCommand);
}

/// <summary>Outcome of confirming an email. The only expected failure is a link that does not work (<see cref="AuthErrorCodes.ConfirmationLinkInvalid"/>).</summary>
public sealed record ConfirmEmailResult(bool Succeeded)
{
    public string? ErrorCode => Succeeded ? null : AuthErrorCodes.ConfirmationLinkInvalid;
}