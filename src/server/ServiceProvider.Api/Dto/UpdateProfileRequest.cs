using System.Text.Json.Serialization;

namespace ServiceProvider.Api.Dto;

/// <summary>Body of <c>PUT /api/providers/{id}</c>: the whole Company profile; an address or email that is left out is cleared.</summary>
/// <param name="BusinessName">The business or brand name; required. Cleaned up first: curly quotes become straight ones, long dashes become <c>-</c>, the ends are trimmed and every run of whitespace becomes one space. Up to 30 characters after cleanup, made of Latin letters without accents (A-Z, a-z), digits, the space, the ampersand and <c>. , ' " / ( ) ! -</c>, with at least one letter or digit.</param>
/// <param name="Phones">1 to 2 phone numbers, 10-digit US numbers in any common format, in the order to save.</param>
/// <param name="Address">The address as one line of text; optional. It is cleaned up first: curly quotes become straight ones, the ends are trimmed and every run of whitespace becomes one space; empty then means no address. Up to 100 characters after cleanup, made of Latin letters (A-Z, a-z), digits, the space, the ampersand and <c>. , ' " / ( ) ! - # : ;</c>. Saved and returned in its cleaned-up form.</param>
/// <param name="Email">The business email shown on Documents; optional. Trimmed and saved as typed; up to 254 characters and a valid email address (<c>profile.email_invalid</c> otherwise, <c>profile.too_long</c> when too long). Empty or missing clears it. Separate from the sign-in email.</param>
/// <param name="Version">The <c>version</c> of the profile as last read; an older one returns <c>409 resource.changed_elsewhere</c>.</param>
/// <remarks>
/// Nullable on purpose: a missing name or missing phones are field errors (<c>profile.business_name_required</c>,
/// <c>profile.phones_required</c>) from the handler, not a generic <c>validation.failed</c> from model binding.
/// </remarks>
public sealed record UpdateProfileRequest(
    string? BusinessName,
    IReadOnlyList<string?>? Phones,
    string? Address,
    string? Email,
    [property: JsonNumberHandling(JsonNumberHandling.Strict)] int Version);