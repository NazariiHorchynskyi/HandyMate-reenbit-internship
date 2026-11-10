namespace ServiceProvider.Application.Auth.ResendConfirmation;

/// <summary>
/// Sends a new confirmation link to the signed-in user when the email is not confirmed yet (Story 1.2).
/// Nothing is reported back whether a link was sent or not: the caller sees the same outcome in every case.
/// </summary>
public sealed class ResendConfirmationCommandHandler(IAccountService accountService, IConfirmationEmailDispatcher confirmationEmails)
{
    public async Task HandleAsync(ResendConfirmationCommand command, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(command);

        var account = await accountService.FindEmailAsync(command.UserId, cancellationToken);

        // A deleted user or a confirmed email: nothing to send. Checked here so such a request does not use up the
        // one-email-per-minute slot of the address.
        if (account is null || account.EmailConfirmed)
        {
            return;
        }

        await confirmationEmails.SendAsync(account.Email, cancellationToken);
    }
}