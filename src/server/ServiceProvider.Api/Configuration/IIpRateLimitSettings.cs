namespace ServiceProvider.Api.Configuration;

/// <summary>A per-client-IP fixed-window limit: <see cref="PermitLimit"/> requests in each <see cref="Window"/>.</summary>
internal interface IIpRateLimitSettings
{
    /// <summary>Requests per window, failed ones included.</summary>
    int PermitLimit { get; }

    /// <summary>Window length.</summary>
    TimeSpan Window { get; }
}