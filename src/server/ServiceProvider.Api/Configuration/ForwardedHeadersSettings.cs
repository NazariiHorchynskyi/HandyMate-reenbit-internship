namespace ServiceProvider.Api.Configuration;

/// <summary>
/// Networks allowed to set <c>X-Forwarded-For</c> and <c>X-Forwarded-Proto</c> (the Azure ingress). Empty, the default:
/// the headers are ignored, so a client cannot fake its address.
/// </summary>
internal sealed class ForwardedHeadersSettings
{
    public const string SectionName = "ForwardedHeaders";

    /// <summary>Networks in CIDR form (for example <c>100.100.0.0/16</c>) whose forwarded headers are trusted.</summary>
    public string[] KnownNetworks { get; init; } = [];
}