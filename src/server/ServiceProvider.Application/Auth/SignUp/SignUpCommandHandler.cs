using Microsoft.Extensions.Logging;

using ServiceProvider.Application.Auth.Sessions;
using ServiceProvider.Domain.Providers;

namespace ServiceProvider.Application.Auth.SignUp;

/// <summary>Creates an account with its Provider, sends the email confirmation link and signs the new user in (Story 1.2).</summary>
public sealed partial class SignUpCommandHandler(
    IAccountService accountService,
    ISessionIssuer sessionIssuer,
    IConfirmationEmailDispatcher confirmationEmails,
    TimeProvider timeProvider,
    ILogger<SignUpCommandHandler> logger)
{
    /// <summary>The event name is the key for alerts and metrics; do not rename it.</summary>
    public const string ConfirmationEmailFailedEventName = "SignUpConfirmationEmailFailed";

    /// <summary>The Identity column length for emails.</summary>
    public const int EmailMaxLength = EmailAddressRules.MaxLength;

    /// <summary>
    /// Eastern, stored when the browser sends no time zone or an unknown one (agreed at the 2026-11-04 sync).
    /// The user can change it in Story 1.8.
    /// </summary>
    /// <remarks>
    /// Follow-up for Story 1.8: allow only the 11 US time zones and store this default for any other zone.
    /// Until then any valid IANA zone is kept as sent (Design Note, section 4).
    /// </remarks>
    public const string DefaultTimeZoneId = "America/New_York";

    public async Task<SignUpResult> HandleAsync(SignUpCommand command, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(command);

        var email = command.Email?.Trim() ?? string.Empty;

        var errors = new List<SignUpError>();
        if (!EmailAddressRules.IsValid(email))
        {
            errors.Add(new SignUpError(AuthErrorCodes.EmailInvalid, nameof(SignUpCommand.Email)));
        }

        if (!PasswordPolicy.IsSatisfiedBy(command.Password))
        {
            errors.Add(new SignUpError(AuthErrorCodes.PasswordTooWeak, nameof(SignUpCommand.Password)));
        }

        if (errors.Count > 0)
        {
            return SignUpResult.Failure([.. errors]);
        }

        var utcNow = timeProvider.GetUtcNow();

        // The sign-in email also starts the profile email, but only if it fits the profile column (254; sign-in allows 256).
        // A longer one leaves the profile email empty: sign-up must not fail on it.
        var profileEmail = email.Length <= CompanyProfileRules.EmailMaxLength ? email : null;
        var provider = Provider.Create(Guid.CreateVersion7(utcNow), utcNow, ResolveTimeZone(command.TimeZoneId), profileEmail);

        var result = await accountService.CreateAsync(email, command.Password, provider, cancellationToken);

        if (result == CreateAccountResult.Created)
        {
            // The account is saved, so a failed send must not fail sign-up: the dispatcher logs it and the user can resend.
            // Not sent for a taken email (below): that would reveal it to anyone who types it (D6).
            try
            {
                await confirmationEmails.SendAsync(email, cancellationToken);
            }
            catch (Exception exception) when (exception is not OperationCanceledException)
            {
                // The dispatcher swallows only a failed send. Creating the token can fail for other reasons (Key Vault
                // unreachable, the role missing, an unreadable wrapped key); the account is saved either way, and a retry
                // would only answer "sign-up failed". Logged without the email, token or link: the user id and the
                // exception type only (the message may repeat values).
                LogConfirmationEmailFailed(logger, provider.UserId, exception.GetType().Name);
            }

            // Auto sign-in after sign-up, confirmed by the mentor on 2026-11-04: the same session as sign-in.
            var session = await sessionIssuer.IssueAsync(provider.UserId, provider.Id, familyId: null, cancellationToken);
            return SignUpResult.Success(session);
        }

        return result switch
        {
            // D6: the same generic code whatever the reason; never "this email is already registered".
            CreateAccountResult.EmailTaken => SignUpResult.Failure(new SignUpError(AuthErrorCodes.SignUpFailed)),
            CreateAccountResult.PasswordRejected => SignUpResult.Failure(
                new SignUpError(AuthErrorCodes.PasswordTooWeak, nameof(SignUpCommand.Password))),
            _ => throw new InvalidOperationException($"Unknown {nameof(CreateAccountResult)}: {result}."),
        };
    }

    [LoggerMessage(
        EventId = 2004,
        EventName = ConfirmationEmailFailedEventName,
        Level = LogLevel.Error,
        Message = "The confirmation email after sign-up could not be prepared for user {UserId} ({ExceptionType}); sign-up continues.")]
    private static partial void LogConfirmationEmailFailed(ILogger logger, Guid userId, string exceptionType);

    /// <summary>Keeps a valid IANA id; anything else (missing, unknown, a Windows id) becomes the default.</summary>
    private static string ResolveTimeZone(string? timeZoneId)
    {
        var trimmed = timeZoneId?.Trim();

        // Succeeds only for IANA ids (on Windows and Linux), so "Eastern Standard Time" is not stored.
        return !string.IsNullOrEmpty(trimmed) && TimeZoneInfo.TryConvertIanaIdToWindowsId(trimmed, out _)
            ? trimmed
            : DefaultTimeZoneId;
    }
}