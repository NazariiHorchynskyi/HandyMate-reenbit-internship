namespace ServiceProvider.Api.Dto;

/// <summary>Body of <c>POST /api/auth/sign-up</c>.</summary>
/// <param name="Email">The sign-in email.</param>
/// <param name="Password">At least 8 characters, with a capital letter and a digit (D2).</param>
/// <param name="TimeZoneId">IANA time zone from the browser, e.g. <c>America/Chicago</c>; stored as the matching US time zone, or as <c>America/New_York</c> when it is missing, unknown or outside the US.</param>
/// <remarks>
/// Nullable on purpose: a missing email or password is a field error (<c>auth.email_invalid</c>, <c>auth.password_too_weak</c>)
/// from the handler, not a generic <c>validation.failed</c> from model binding.
/// </remarks>
public sealed record SignUpRequest(string? Email, string? Password, string? TimeZoneId);