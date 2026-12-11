namespace ServiceProvider.Api.Configuration;

/// <summary>
/// Requests to the Customer's Estimate and Invoice links allowed per client IP in a fixed window, every route of both (the documents, the versions and the Estimate's answers)
/// together: one counter, because the Invoice routes use this policy too (Design Note 5.9-T1, decision 4), so its name and keys keep saying Estimate. It slows down guessing tokens; the page's poll of about one a minute fits easily.
/// Set per environment, e.g. <c>RateLimiting__PublicEstimate__PermitLimit</c> and <c>RateLimiting__PublicEstimate__Window</c> (<c>00:01:00</c>).
/// </summary>
internal sealed class PublicEstimateRateLimitSettings : IIpRateLimitSettings
{
    public const string SectionName = "RateLimiting:PublicEstimate";
    public const string PolicyName = "public-estimate";

    /// <summary>Requests per window. Default: 60 (Design Note 4.7-T1, decision 5).</summary>
    public int PermitLimit { get; init; } = 60;

    /// <summary>Window length. Default: 1 minute.</summary>
    public TimeSpan Window { get; init; } = TimeSpan.FromMinutes(1);
}