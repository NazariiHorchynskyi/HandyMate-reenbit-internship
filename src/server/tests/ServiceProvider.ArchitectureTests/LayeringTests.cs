using System.Reflection;

using ServiceProvider.Api.Controllers;
using ServiceProvider.Application.Status;
using ServiceProvider.Infrastructure.Persistence;

namespace ServiceProvider.ArchitectureTests;

/// <summary>The dependency rule: Api → Infrastructure → Application → Domain. Inner layers know nothing about outer ones.</summary>
public sealed class LayeringTests
{
    private static readonly Assembly Application = typeof(StatusService).Assembly;
    private static readonly Assembly Infrastructure = typeof(AppDbContext).Assembly;
    private static readonly Assembly Api = typeof(StatusController).Assembly;

    [Fact]
    public void Application_does_not_reference_Infrastructure_or_Api()
    {
        var references = Application.GetReferencedAssemblies().Select(name => name.Name).ToArray();

        Assert.DoesNotContain(Infrastructure.GetName().Name, references);
        Assert.DoesNotContain(Api.GetName().Name, references);
    }

    [Fact]
    public void Infrastructure_does_not_reference_Api()
    {
        var references = Infrastructure.GetReferencedAssemblies().Select(name => name.Name).ToArray();

        Assert.DoesNotContain(Api.GetName().Name, references);
    }

    [Theory]
    [InlineData("Azure.Communication.Email")]
    [InlineData("MailKit")]
    [InlineData("MimeKit")]
    public void Email_provider_SDKs_stay_in_Infrastructure(string sdk)
    {
        Assert.DoesNotContain(sdk, Application.GetReferencedAssemblies().Select(name => name.Name));
        Assert.DoesNotContain(sdk, Api.GetReferencedAssemblies().Select(name => name.Name));
        Assert.Contains(sdk, Infrastructure.GetReferencedAssemblies().Select(name => name.Name));
    }

    [Fact]
    public void Api_reaches_the_database_only_through_Application_ports()
    {
        var offenders = Api.GetTypes()
            .Where(type => type.GetConstructors(BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.Instance)
                .Any(constructor => constructor.GetParameters().Any(parameter => parameter.ParameterType == typeof(AppDbContext))))
            .Select(type => type.FullName)
            .ToArray();

        Assert.Empty(offenders);
    }
}