using System.Reflection;

using ServiceProvider.Application.Status;

namespace ServiceProvider.Api;

internal sealed class ApplicationInfo(IHostEnvironment environment) : IApplicationInfo
{
    public string Version { get; } = ReadVersion();

    public string EnvironmentName => environment.EnvironmentName;

    private static string ReadVersion()
    {
        var version = typeof(ApplicationInfo).Assembly.GetCustomAttribute<AssemblyInformationalVersionAttribute>()?.InformationalVersion ?? "0.0.0";

        // Drop the "+<commit>" build metadata.
        return version.Split('+', 2)[0];
    }
}