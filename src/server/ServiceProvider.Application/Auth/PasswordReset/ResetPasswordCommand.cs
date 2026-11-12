using ServiceProvider.Application.Auth.Sessions;

namespace ServiceProvider.Application.Auth.PasswordReset;

/// <param name="UserId">The user id from the link, as received (it may not be a valid id).</param>
/// <param name="Token">The token from the link. A secret: never logged.</param>
/// <param name="NewPassword">The new password, checked against <see cref="PasswordPolicy"/>. Never logged.</param>
public sealed record ResetPasswordCommand(string UserId, string Token, string NewPassword)
{
    // Neither the token nor the password may end up in logs through the record's generated ToString.
    public override string ToString() => nameof(ResetPasswordCommand);
}

/// <summary>Outcome of a reset: the new session (the user is signed in), or one error code.</summary>
public sealed class ResetPasswordOutcome
{
    private ResetPasswordOutcome(AuthSession? session, string? errorCode, string? field)
    {
        Session = session;
        ErrorCode = errorCode;
        Field = field;
    }

    public AuthSession? Session { get; }

    /// <summary>A code from <see cref="AuthErrorCodes"/>; null on success.</summary>
    public string? ErrorCode { get; }

    /// <summary>The command property the error belongs to (<c>NewPassword</c>), or null for the whole request.</summary>
    public string? Field { get; }

    public bool Succeeded => Session is not null;

    public static ResetPasswordOutcome Success(AuthSession session) => new(session, null, null);

    public static ResetPasswordOutcome LinkInvalid() => new(null, AuthErrorCodes.ResetLinkInvalid, null);

    /// <summary>The new password breaks D2: the same field code as sign-up.</summary>
    public static ResetPasswordOutcome PasswordTooWeak() =>
        new(null, AuthErrorCodes.PasswordTooWeak, nameof(ResetPasswordCommand.NewPassword));
}