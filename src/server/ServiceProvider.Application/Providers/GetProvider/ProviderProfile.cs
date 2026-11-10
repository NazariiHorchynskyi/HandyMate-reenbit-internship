namespace ServiceProvider.Application.Providers.GetProvider;

/// <summary>The Company profile of a Provider. Business name, phones, address and logo come with Stories 1.5 and 1.7.</summary>
/// <param name="Id">The Provider id.</param>
/// <param name="TimeZoneId">IANA time zone, e.g. "America/Chicago".</param>
/// <param name="TrialStartedAt">When the Trial started (UTC).</param>
public sealed record ProviderProfile(Guid Id, string TimeZoneId, DateTimeOffset TrialStartedAt);