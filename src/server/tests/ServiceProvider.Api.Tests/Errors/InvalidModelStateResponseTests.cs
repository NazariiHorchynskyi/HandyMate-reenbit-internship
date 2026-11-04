using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Abstractions;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;

using ServiceProvider.Api.Dto;
using ServiceProvider.Api.Errors;
using ServiceProvider.Api.Tests.TestSupport;

namespace ServiceProvider.Api.Tests.Errors;

public sealed class InvalidModelStateResponseTests
{
    [Fact]
    public void Invalid_request_body_returns_validation_failed_problem_without_parser_messages()
    {
        using var factory = new ApiFactory();
        var options = factory.Services.GetRequiredService<IOptions<ApiBehaviorOptions>>().Value;
        var actionContext = new ActionContext(new DefaultHttpContext(), new RouteData(), new ActionDescriptor());
        actionContext.ModelState.AddModelError("$.email", "secret parser detail");

        var result = Assert.IsType<ObjectResult>(options.InvalidModelStateResponseFactory(actionContext));

        Assert.Equal(StatusCodes.Status400BadRequest, result.StatusCode);
        Assert.Contains(ApiProblems.ContentType, result.ContentTypes);
        var problem = Assert.IsType<ApiProblemDetails>(result.Value);
        Assert.Equal(ErrorCodes.ValidationFailed, problem.Code);
        Assert.Null(problem.Errors);
        Assert.DoesNotContain("secret", problem.Title, StringComparison.Ordinal);
    }
}