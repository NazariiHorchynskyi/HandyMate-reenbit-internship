namespace ServiceProvider.Application.Auth.ConfirmEmail;

/// <summary>Confirms the email of a user from the link sent by email (Story 1.2).</summary>
public sealed class ConfirmEmailCommandHandler(IEmailConfirmationService confirmationService)
{
    public async Task<ConfirmEmailResult> HandleAsync(ConfirmEmailCommand command, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(command);

        // A link that was cut or edited is the same failure as an expired one: the user can only ask for a new link.
        if (!Guid.TryParse(command.UserId, out var userId) || userId == Guid.Empty || string.IsNullOrWhiteSpace(command.Token))
        {
            return new ConfirmEmailResult(Succeeded: false);
        }

        var confirmed = await confirmationService.ConfirmAsync(userId, command.Token, cancellationToken);

        return new ConfirmEmailResult(confirmed);
    }
}