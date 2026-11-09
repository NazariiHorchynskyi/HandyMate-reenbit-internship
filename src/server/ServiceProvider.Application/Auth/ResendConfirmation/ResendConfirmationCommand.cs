namespace ServiceProvider.Application.Auth.ResendConfirmation;

/// <param name="Email">The email the user signed up with.</param>
public sealed record ResendConfirmationCommand(string Email)
{
    // The email is personal data and must not end up in logs through the record's generated ToString.
    public override string ToString() => nameof(ResendConfirmationCommand);
}