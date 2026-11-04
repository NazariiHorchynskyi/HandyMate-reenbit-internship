using System.Reflection;

using ServiceProvider.Application.Auth;
using ServiceProvider.Domain.Providers;

namespace ServiceProvider.ArchitectureTests;

/// <summary>Domain and Application stay free of frameworks: Identity, EF Core and JWT live in Infrastructure.</summary>
public sealed class LayerDependencyTests
{
    private static readonly string[] InfrastructureFrameworks =
    [
        "Microsoft.AspNetCore",
        "Microsoft.EntityFrameworkCore",
        "Microsoft.Extensions.Identity",
        "Microsoft.IdentityModel",
        "Microsoft.Data.SqlClient",
    ];

    [Fact]
    public void Domain_DoesNotReferenceInfrastructureFrameworks()
    {
        AssertNoFrameworkReferences(typeof(Provider).Assembly);
    }

    [Fact]
    public void Application_DoesNotReferenceInfrastructureFrameworks()
    {
        AssertNoFrameworkReferences(typeof(ITokenService).Assembly);
    }

    private static void AssertNoFrameworkReferences(Assembly assembly)
    {
        var forbidden = assembly.GetReferencedAssemblies()
            .Select(a => a.Name ?? string.Empty)
            .Where(name => InfrastructureFrameworks.Any(prefix => name.StartsWith(prefix, StringComparison.Ordinal)))
            .ToList();

        Assert.Empty(forbidden);
    }
}