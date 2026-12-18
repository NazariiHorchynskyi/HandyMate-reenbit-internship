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
        using var factory = ApiFactory.Shared();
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

    [Fact]
    public void A_body_over_the_logo_upload_size_limit_returns_logo_too_large_on_the_field_logo()
    {
        using var factory = ApiFactory.Shared();
        var options = factory.Services.GetRequiredService<IOptions<ApiBehaviorOptions>>().Value;
        var context = ContextWithLimit(limit: 1000, contentLength: 1001, new OverSizeLimitFieldErrorAttribute("logo", ErrorCodes.LogoTooLarge));
        var actionContext = new ActionContext(context, new RouteData(), new ActionDescriptor());
        actionContext.ModelState.AddModelError("logo", "Request body too large.");

        var result = Assert.IsType<ObjectResult>(options.InvalidModelStateResponseFactory(actionContext));

        Assert.Equal(StatusCodes.Status400BadRequest, result.StatusCode);
        var problem = Assert.IsType<ApiProblemDetails>(result.Value);
        Assert.Equal(ErrorCodes.ValidationFailed, problem.Code);
        Assert.Equal([new ApiFieldError("logo", ErrorCodes.LogoTooLarge)], problem.Errors);
    }

    [Theory]
    [InlineData(1000)]
    [InlineData(10)]
    [InlineData(null)]
    public void A_body_within_the_limit_or_of_unknown_length_stays_the_bare_validation_failed(int? contentLength)
    {
        using var factory = ApiFactory.Shared();
        var options = factory.Services.GetRequiredService<IOptions<ApiBehaviorOptions>>().Value;
        var actionContext = new ActionContext(ContextWithLimit(limit: 1000, contentLength), new RouteData(), new ActionDescriptor());

        var result = Assert.IsType<ObjectResult>(options.InvalidModelStateResponseFactory(actionContext));

        Assert.Null(Assert.IsType<ApiProblemDetails>(result.Value).Errors);
    }

    [Fact]
    public void A_body_over_the_limit_of_an_endpoint_without_a_field_error_stays_the_bare_validation_failed()
    {
        using var factory = ApiFactory.Shared();
        var options = factory.Services.GetRequiredService<IOptions<ApiBehaviorOptions>>().Value;
        var actionContext = new ActionContext(ContextWithLimit(limit: 1000, contentLength: 1001), new RouteData(), new ActionDescriptor());

        var result = Assert.IsType<ObjectResult>(options.InvalidModelStateResponseFactory(actionContext));

        var problem = Assert.IsType<ApiProblemDetails>(result.Value);
        Assert.Equal(ErrorCodes.ValidationFailed, problem.Code);
        Assert.Null(problem.Errors);
    }

    [Fact]
    public void A_body_over_the_limit_of_an_endpoint_without_a_limit_stays_the_bare_validation_failed()
    {
        using var factory = ApiFactory.Shared();
        var options = factory.Services.GetRequiredService<IOptions<ApiBehaviorOptions>>().Value;
        var context = new DefaultHttpContext();
        context.Request.ContentLength = long.MaxValue;
        var actionContext = new ActionContext(context, new RouteData(), new ActionDescriptor());

        var result = Assert.IsType<ObjectResult>(options.InvalidModelStateResponseFactory(actionContext));

        Assert.Null(Assert.IsType<ApiProblemDetails>(result.Value).Errors);
    }

    private static DefaultHttpContext ContextWithLimit(long limit, long? contentLength, params object[] otherMetadata)
    {
        var context = new DefaultHttpContext();
        context.Request.ContentLength = contentLength;
        context.SetEndpoint(new Endpoint(
            requestDelegate: null,
            new EndpointMetadataCollection([new RequestSizeLimitAttribute(limit), .. otherMetadata]),
            displayName: "test"));
        return context;
    }
}