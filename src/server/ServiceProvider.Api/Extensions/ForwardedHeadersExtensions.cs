using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.Extensions.Options;

using ServiceProvider.Api.Configuration;

using IPNetwork = System.Net.IPNetwork;

namespace ServiceProvider.Api.Extensions;

internal static class ForwardedHeadersExtensions
{
    public static IServiceCollection AddForwardedHeaders(this IServiceCollection services, IConfiguration configuration)
    {
        services.AddOptions<ForwardedHeadersSettings>()
            .Bind(configuration.GetSection(ForwardedHeadersSettings.SectionName))
            .Validate(
                // An empty entry (a variable set to nothing) means "no network", not an error.
                settings => settings.KnownNetworks.All(network => string.IsNullOrWhiteSpace(network) || IPNetwork.TryParse(network, out _)),
                $"{ForwardedHeadersSettings.SectionName}:KnownNetworks must hold networks in CIDR form, for example 100.100.0.0/16.")
            .ValidateOnStart();

        services.AddOptions<ForwardedHeadersOptions>().Configure<IOptions<ForwardedHeadersSettings>>((options, settings) =>
        {
            options.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;

            // Only the address the trusted network added last is used: a client cannot put a fake one first.
            options.ForwardLimit = 1;

            // Without a configured network only loopback is trusted (the default), so the headers are ignored from anywhere else.
            foreach (var network in settings.Value.KnownNetworks.Where(network => !string.IsNullOrWhiteSpace(network)))
            {
                options.KnownIPNetworks.Add(IPNetwork.Parse(network));
            }
        });

        return services;
    }
}