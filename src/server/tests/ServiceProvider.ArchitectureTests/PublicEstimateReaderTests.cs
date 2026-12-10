using System.Reflection;

using ServiceProvider.Application.Estimates.PublicEstimates;
using ServiceProvider.Application.Estimates.PublicEstimates.AnswerEstimate;

namespace ServiceProvider.ArchitectureTests;

/// <summary>
/// The reader of the Customer's link ignores the Provider isolation filter on purpose (Design Note 4.7-T1, decision 7), so only the
/// handlers that check the token may take it: the read and, from Design Note 4.8-T1, the answer (it reads the view back). A new user of it is a deliberate, reviewed change to this list.
/// </summary>
public sealed class PublicEstimateReaderTests
{
    [Fact]
    public void Only_the_public_estimate_handlers_take_the_unfiltered_reader()
    {
        var users = new[] { typeof(IPublicEstimateReader).Assembly, typeof(Infrastructure.DependencyInjection).Assembly, typeof(Api.Dto.EstimateResponse).Assembly }
            .SelectMany(assembly => assembly.GetTypes())
            .Where(type => type.GetConstructors(BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.Instance)
                .Any(constructor => constructor.GetParameters().Any(parameter => parameter.ParameterType == typeof(IPublicEstimateReader))))
            .ToList();

        Assert.Equal([typeof(AnswerEstimateCommandHandler), typeof(PublicEstimateQueryHandler)], users.OrderBy(type => type.Name, StringComparer.Ordinal));
    }
}