using System.Reflection;

using ServiceProvider.Application.Estimates.PublicEstimates;

namespace ServiceProvider.ArchitectureTests;

/// <summary>
/// The reader of the Customer's link ignores the Provider isolation filter on purpose (Design Note 4.7-T1, decision 7), so only the
/// one handler that checks the token may take it. A new user of it is a deliberate, reviewed change to this list.
/// </summary>
public sealed class PublicEstimateReaderTests
{
    [Fact]
    public void Only_the_public_estimate_handler_takes_the_unfiltered_reader()
    {
        var users = new[] { typeof(IPublicEstimateReader).Assembly, typeof(Infrastructure.DependencyInjection).Assembly, typeof(Api.Dto.EstimateResponse).Assembly }
            .SelectMany(assembly => assembly.GetTypes())
            .Where(type => type.GetConstructors(BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.Instance)
                .Any(constructor => constructor.GetParameters().Any(parameter => parameter.ParameterType == typeof(IPublicEstimateReader))))
            .ToList();

        Assert.Equal([typeof(PublicEstimateQueryHandler)], users);
    }
}