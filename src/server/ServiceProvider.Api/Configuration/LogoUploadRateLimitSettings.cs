namespace ServiceProvider.Api.Configuration;

/// <summary>
/// Logo uploads allowed per client IP in a fixed window. An upload carries a file of up to 2 MB, so it is limited
/// on its own (Design Note 1.7-T3).
/// Set per environment, e.g. <c>RateLimiting__LogoUpload__PermitLimit</c> and <c>RateLimiting__LogoUpload__Window</c> (<c>00:15:00</c>).
/// </summary>
internal sealed class LogoUploadRateLimitSettings : IIpRateLimitSettings
{
    public const string SectionName = "RateLimiting:LogoUpload";
    public const string PolicyName = "logo-upload";

    /// <summary>Uploads per window, refused ones included. Default: 10, enough to try a few files and replace the logo.</summary>
    public int PermitLimit { get; init; } = 10;

    /// <summary>Window length. Default: 15 minutes.</summary>
    public TimeSpan Window { get; init; } = TimeSpan.FromMinutes(15);
}