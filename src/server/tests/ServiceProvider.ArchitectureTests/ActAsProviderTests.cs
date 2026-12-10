using System.Reflection;

using ServiceProvider.Infrastructure.Persistence;

namespace ServiceProvider.ArchitectureTests;

/// <summary>
/// <c>AppDbContext.ActAsProvider</c> lets a context write as a Provider nobody signed in as (Design Note 4.8-T1, decision 1), so
/// only the public repository of the Customer's link may call it, with the Provider of the Estimate it found by the token. A new
/// caller is a deliberate, reviewed change to this test. The calls are found by <see cref="CallSites"/>.
/// </summary>
public sealed class ActAsProviderTests
{
    [Fact]
    public void Only_the_public_estimate_repository_calls_ActAsProvider()
    {
        var target = typeof(AppDbContext).GetMethod("ActAsProvider", BindingFlags.Instance | BindingFlags.NonPublic)!;
        Assert.NotNull(target);

        var callers = CallSites.CallersOf(called => called.MetadataToken == target.MetadataToken && called.Module == target.Module);

        Assert.Equal([typeof(AppDbContext).Namespace + ".PublicEstimateRepository"], callers);
    }
}