namespace ServiceProvider.Api.Dto;

/// <summary>Body of <c>POST /api/auth/confirm-email</c>: the two values from the confirmation link.</summary>
/// <param name="UserId">The <c>userId</c> from the link.</param>
/// <param name="Token">The <c>token</c> from the link.</param>
/// <remarks>
/// Nullable and not a Guid on purpose: a missing, cut or edited value is a link that does not work
/// (<c>auth.confirmation_link_invalid</c>), the same answer as for an expired link.
/// </remarks>
public sealed record ConfirmEmailRequest(string? UserId, string? Token);