using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Logging;

using ServiceProvider.Api.Logging;

namespace ServiceProvider.Api.Extensions;

internal static class LoggingExtensions
{
    /// <summary>
    /// Wraps every log provider registered so far (the console one by default) in <see cref="RedactingLoggerProvider"/>, so the token
    /// of an Estimate's link is not written (Design Note 4.7-T1, decision 6). A provider added later is not wrapped.
    /// </summary>
    public static IServiceCollection AddDocumentLinkTokenRedaction(this IServiceCollection services)
    {
        var providers = services.Where(descriptor => descriptor.ServiceType == typeof(ILoggerProvider) && !descriptor.IsKeyedService).ToList();
        foreach (var descriptor in providers)
        {
            services.Remove(descriptor);
            services.Add(ServiceDescriptor.Describe(
                typeof(ILoggerProvider),
                serviceProvider => new RedactingLoggerProvider(CreateInner(serviceProvider, descriptor)),
                descriptor.Lifetime));
        }

        return services;
    }

    private static ILoggerProvider CreateInner(IServiceProvider serviceProvider, ServiceDescriptor descriptor) =>
        descriptor.ImplementationInstance as ILoggerProvider
        ?? (descriptor.ImplementationFactory is { } factory ? (ILoggerProvider)factory(serviceProvider) : null)
        ?? (ILoggerProvider)ActivatorUtilities.CreateInstance(serviceProvider, descriptor.ImplementationType!);
}