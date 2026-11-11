namespace ServiceProvider.Infrastructure.Client;

/// <summary>Where the client application (the Angular app) lives, bound from the <c>Client</c> section. Validated on start by <see cref="ClientOptionsValidator"/>.</summary>
public sealed class ClientOptions
{
    public const string SectionName = "Client";

    /// <summary>
    /// Public address of the client, e.g. <c>https://app.example.com</c>. Links in emails start with it.
    /// It comes only from configuration, never from the request, so a forged Host header cannot point a link elsewhere.
    /// </summary>
    public string BaseUrl { get; set; } = string.Empty;
}