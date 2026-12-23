using System.Text.Json.Serialization;

namespace ServiceProvider.Api.Dto;

/// <summary>Body of <c>PUT /api/providers/{id}/tax-and-time-zone</c>: the Tax settings and the time zone, saved together.</summary>
/// <param name="TaxName">The tax name shown on Documents, e.g. <c>Sales tax</c>; required when <c>taxRate</c> is above 0 and ignored (cleared) at 0. It is cleaned up first: curly quotes become straight ones, the ends are trimmed and every run of whitespace becomes one space. Up to 30 characters after cleanup, made of Latin letters (A-Z, a-z), the space, the ampersand and <c>- . , ' / ( )</c>; no digits.</param>
/// <param name="TaxRate">The tax rate in percent, e.g. <c>8.875</c>; required. From 0 to 100, both included, with up to 3 decimal places. 0 means no tax. Send the value as typed, not one made by floating-point arithmetic.</param>
/// <param name="TimeZoneId">One of the US time zones: <c>America/New_York</c>, <c>America/Chicago</c>, <c>America/Denver</c>, <c>America/Phoenix</c>, <c>America/Los_Angeles</c>, <c>America/Anchorage</c>, <c>America/Adak</c>, <c>Pacific/Honolulu</c>, <c>Pacific/Pago_Pago</c>, <c>Pacific/Guam</c> or <c>America/Puerto_Rico</c>. Another IANA id with the same UTC offsets in January and July is stored as the matching one of these, e.g. <c>America/Detroit</c> as <c>America/New_York</c>.</param>
/// <param name="Version">The <c>version</c> of the profile as last read; an older one returns <c>409 resource.changed_elsewhere</c>.</param>
/// <remarks>
/// Nullable on purpose: a missing rate or time zone is a field error (<c>profile.tax_rate_required</c>,
/// <c>profile.time_zone_invalid</c>) from the handler, not a generic <c>validation.failed</c> from model binding.
/// </remarks>
public sealed record UpdateTaxAndTimeZoneRequest(
    string? TaxName,
    [property: JsonNumberHandling(JsonNumberHandling.Strict)] decimal? TaxRate,
    string? TimeZoneId,
    [property: JsonNumberHandling(JsonNumberHandling.Strict)] int Version);