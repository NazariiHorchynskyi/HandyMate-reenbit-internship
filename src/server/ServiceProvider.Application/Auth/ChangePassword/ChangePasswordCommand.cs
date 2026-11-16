using ServiceProvider.Application.Auth.Sessions;

namespace ServiceProvider.Application.Auth.ChangePassword;

/// <param name="UserId">The signed-in user (the <c>sub</c> claim of the access token), never a value from the request.</param>
/// <param name="ProviderId">The user's Provider (the <c>provider_id</c> claim of the access token).</param>
/// <param name="CurrentPassword">The password the user typed as the current one. Never logged.</param>
/// <param name="NewPassword">The new password, checked against <see cref="PasswordPolicy"/>. Never logged.</param>
public sealed record ChangePasswordCommand(Guid UserId, Guid ProviderId, string CurrentPassword, string NewPassword)
{
    // Neither password may end up in logs through the record's generated ToString.
    public override string ToString() =>
        $"{nameof(ChangePasswordCommand)} {{ UserId = {UserId}, ProviderId = {ProviderId} }}";
}

/// <param name="Field">The command property the error belongs to (<c>CurrentPassword</c> or <c>NewPassword</c>).</param>
/// <param name="Code">A code from <see cref="AuthErrorCodes"/>.</param>
public sealed record ChangePasswordFieldError(string Field, string Code);

/// <summary>
/// Outcome of a password change: the new session (this device stays signed in), the field errors, or an unknown user
/// (the Api answers <c>401</c>).
/// </summary>
public sealed class ChangePasswordOutcome
{
    private ChangePasswordOutcome(AuthSession? session, IReadOnlyList<ChangePasswordFieldError> errors, bool userNotFound)
    {
        Session = session;
        Errors = errors;
        UserNotFound = userNotFound;
    }

    public AuthSession? Session { get; }

    /// <summary>Every field error at once; empty on success and for an unknown user.</summary>
    public IReadOnlyList<ChangePasswordFieldError> Errors { get; }

    /// <summary>The user in the access token no longer exists.</summary>
    public bool UserNotFound { get; }

    public bool Succeeded => Session is not null;

    public static ChangePasswordOutcome Success(AuthSession session) => new(session, [], userNotFound: false);

    public static ChangePasswordOutcome Invalid(IReadOnlyList<ChangePasswordFieldError> errors) =>
        new(null, errors, userNotFound: false);

    public static ChangePasswordOutcome UnknownUser() => new(null, [], userNotFound: true);

    /// <summary>The current password is wrong: a field error, not <c>401</c>, so the client does not refresh its session.</summary>
    public static ChangePasswordOutcome WrongCurrentPassword() =>
        Invalid([new ChangePasswordFieldError(nameof(ChangePasswordCommand.CurrentPassword), AuthErrorCodes.CurrentPasswordWrong)]);

    /// <summary>The new password breaks D2: the same field code as sign-up and reset.</summary>
    public static ChangePasswordOutcome PasswordTooWeak() =>
        Invalid([new ChangePasswordFieldError(nameof(ChangePasswordCommand.NewPassword), AuthErrorCodes.PasswordTooWeak)]);
}