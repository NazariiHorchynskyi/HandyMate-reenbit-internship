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

        // No field errors. Empty or too long input gets the generic code without a database call; the screen checks
        // the format first (1.3-T3), so a user does not see it.
        if (email.Length is 0 or > SignUpCommandHandler.EmailMaxLength
            || password.Length is 0 or > PasswordPolicy.MaxLength)
        {
            return AuthSessionResult.Failure(AuthErrorCodes.InvalidCredentials);
        }

        // An email with no account gets its own code, so the screen can offer to create one (client decision
        // 2026-11-12, Design Note 1.4-T5). A wrong password stays the generic code.
        var result = await accountService.FindByCredentialsAsync(email, password, cancellationToken);
        if (result.Account is not { } account)
        {
            return AuthSessionResult.Failure(result.Outcome == CredentialsOutcome.UnknownEmail
                ? AuthErrorCodes.AccountNotFound
                : AuthErrorCodes.InvalidCredentials);
        }

        // A new sign-in starts a new token family.
        var session = await sessionIssuer.IssueAsync(account.UserId, account.ProviderId, familyId: null, cancellationToken);
        return AuthSessionResult.Success(session);
    }
}