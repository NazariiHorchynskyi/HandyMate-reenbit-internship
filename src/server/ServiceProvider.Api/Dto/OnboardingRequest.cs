namespace ServiceProvider.Api.Dto;

/// <summary>Body of <c>POST /api/providers/{id}/onboarding</c>.</summary>
/// <param name="BusinessName">The business or brand name; required. Cleaned up first: curly quotes become straight ones, long dashes become <c>-</c>, the ends are trimmed and every run of whitespace becomes one space. Up to 30 characters after cleanup, made of Latin letters without accents (A-Z, a-z), digits, the space, the ampersand and <c>. , ' " / ( ) ! -</c>, with at least one letter or digit.</param>
/// <param name="Phone">The main phone number, a 10-digit US number in any common format, e.g. <c>(555) 234-5678</c>; required.</param>
/// <remarks>
/// Nullable on purpose: a missing name or phone is a field error (<c>profile.business_name_required</c>,
/// <c>profile.phone_required</c>) from the handler, not a generic <c>validation.failed</c> from model binding.
/// </remarks>
public sealed record OnboardingRequest(string? BusinessName, string? Phone);