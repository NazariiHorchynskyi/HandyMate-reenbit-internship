namespace ServiceProvider.Application.Auth.ResendConfirmation;

/// <param name="UserId">The signed-in user (the <c>sub</c> claim of the access token).</param>
public sealed record ResendConfirmationCommand(Guid UserId);