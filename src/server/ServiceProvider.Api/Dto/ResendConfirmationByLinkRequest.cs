namespace ServiceProvider.Api.Dto;

/// <summary>Body of <c>POST /api/auth/resend-confirmation-by-link</c>: the user from the confirmation link.</summary>
/// <param name="UserId">The <c>userId</c> from the link.</param>
/// <remarks>
/// Nullable and not a Guid on purpose: a missing, cut or edited value gets the same <c>202</c> as a real one,
/// so no answer shows whether a user exists (D6).
/// </remarks>
public sealed record ResendConfirmationByLinkRequest(string? UserId);