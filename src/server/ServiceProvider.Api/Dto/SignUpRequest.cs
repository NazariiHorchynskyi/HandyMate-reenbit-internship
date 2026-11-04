namespace ServiceProvider.Api.Dto;

/// <summary>Body of <c>POST /api/auth/sign-up</c>.</summary>
/// <param name="Email">The sign-in email.</param>
/// <param name="Password">At least 8 characters, with a capital letter and a digit (D2).</param>
/// <param name="TimeZoneId">IANA time zone from the browser, e.g. <c>America/Chicago</c>; a default is stored when it is missing or unknown.</param>
/// <remarks>
/// Nullable on purpose: a missing email or password is a field error (<c>auth.email_invalid</c>, <c>auth.password_too_weak</c>)
/// from the handler, not a generic <c>validation.failed</c> from model binding.
/// </remarks>
public sealed record SignUpRequest(string? Email, string? Password, string? TimeZoneId);