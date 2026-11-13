namespace ServiceProvider.Application.Providers.UpdateTaxAndTimeZone;

/// <param name="ProviderId">The Provider to change; only the signed-in Provider's own id finds anything.</param>
/// <param name="TaxName">The tax name as typed; required when <paramref name="TaxRate"/> is above 0, ignored at 0.</param>
/// <param name="TaxRate">The tax rate in percent, e.g. 8.875; required, 0 means no tax.</param>
/// <param name="TimeZoneId">One of the supported US time zones, e.g. "America/Chicago".</param>
/// <param name="Version">The <see cref="Domain.Providers.Provider.Version"/> the client read.</param>
public sealed record UpdateTaxAndTimeZoneCommand(
    Guid ProviderId,
    string? TaxName,
    decimal? TaxRate,
    string? TimeZoneId,
    int Version);