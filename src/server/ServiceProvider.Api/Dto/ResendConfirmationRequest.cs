namespace ServiceProvider.Api.Dto;

/// <summary>Body of <c>POST /api/auth/resend-confirmation</c>.</summary>
/// <param name="Email">The email the user signed up with.</param>
/// <remarks>
/// Nullable on purpose: a missing or malformed email gets the same <c>202</c> as any other, so the answer never
/// tells whether an email is registered (D6).
/// </remarks>
public sealed record ResendConfirmationRequest(string? Email);