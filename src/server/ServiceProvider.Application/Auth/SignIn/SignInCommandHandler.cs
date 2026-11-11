using ServiceProvider.Application.Auth.Sessions;
using ServiceProvider.Application.Auth.SignUp;

namespace ServiceProvider.Application.Auth.SignIn;

/// <summary>Signs a Provider in with email and password (Story 1.3).</summary>
public sealed class SignInCommandHandler(IAccountService accountService, ISessionIssuer sessionIssuer)
{
    public async Task<AuthSessionResult> HandleAsync(SignInCommand command, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(command);

        var email = command.Email?.Trim() ?? string.Empty;
        var password = command.Password ?? string.Empty;

        // No field errors: every failure is the same generic code, so the response never says what was wrong (D6).
        // Input that no account can have is rejected without a database call; the screen checks the format (1.3-T3).
        if (email.Length is 0 or > SignUpCommandHandler.EmailMaxLength
            || password.Length is 0 or > PasswordPolicy.MaxLength)
        {
            return AuthSessionResult.Failure(AuthErrorCodes.InvalidCredentials);
        }

        var account = await accountService.FindByCredentialsAsync(email, password, cancellationToken);
        if (account is null)
        {
            return AuthSessionResult.Failure(AuthErrorCodes.InvalidCredentials);
        }

        // A new sign-in starts a new token family.
        var session = await sessionIssuer.IssueAsync(account.UserId, account.ProviderId, familyId: null, cancellationToken);
        return AuthSessionResult.Success(session);
    }
}