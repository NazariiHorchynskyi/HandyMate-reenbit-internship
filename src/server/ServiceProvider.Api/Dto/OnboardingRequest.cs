namespace ServiceProvider.Api.Dto;

/// <summary>Body of <c>POST /api/providers/{id}/onboarding</c>.</summary>
/// <param name="BusinessName">The business or brand name, up to 30 characters; optional.</param>
/// <param name="Phone">The main phone number, a 10-digit US number in any common format, e.g. <c>(555) 234-5678</c>; required.</param>
/// <remarks>
/// Nullable on purpose: a missing phone is a field error (<c>profile.phone_required</c>) from the handler, not a
/// generic <c>validation.failed</c> from model binding.
/// </remarks>
public sealed record OnboardingRequest(string? BusinessName, string? Phone);