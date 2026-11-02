namespace ServiceProvider.Api.Configuration;

/// <summary>Origins allowed to call the API from a browser (the Angular client).</summary>
internal sealed class CorsSettings
{
    public const string SectionName = "Cors";
    public const string ClientPolicyName = "Client";

    public string[] AllowedOrigins { get; init; } = [];
}