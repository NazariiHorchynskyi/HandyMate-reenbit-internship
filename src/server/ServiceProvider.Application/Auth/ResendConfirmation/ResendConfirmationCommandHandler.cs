namespace ServiceProvider.Application.Auth.ResendConfirmation;

/// <summary>
/// Sends a new confirmation link when the account exists and is not confirmed yet (Story 1.2).
/// Whatever happens, the caller sees the same outcome (nothing), so the API never says whether an email is registered (D6).
/// </summary>
public sealed class ResendConfirmationCommandHandler(IConfirmationEmailDispatcher confirmationEmails)
{
    public async Task HandleAsync(ResendConfirmationCommand command, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(command);

        var email = command.Email?.Trim() ?? string.Empty;

        // The same silence as for an unknown email: the response must not tell a bad address from a good one.
        if (!EmailAddressRules.IsValid(email))
        {
            return;
        }

        await confirmationEmails.SendAsync(email, cancellationToken);
    }
}