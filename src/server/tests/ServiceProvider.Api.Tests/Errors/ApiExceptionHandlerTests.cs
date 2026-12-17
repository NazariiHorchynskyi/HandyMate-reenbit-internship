using System.Text.Json;

using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;

using ServiceProvider.Api.Errors;
using ServiceProvider.Api.Tests.TestSupport;

namespace ServiceProvider.Api.Tests.Errors;

public sealed class ApiExceptionHandlerTests
{
    [Fact]
    public async Task Handles_any_exception_as_500_problem_without_leaking_its_message()
    {
        var handler = new ApiExceptionHandler(NullLogger<ApiExceptionHandler>.Instance);
        var context = new DefaultHttpContext();
        await using var body = new MemoryStream();
        context.Response.Body = body;

        var handled = await handler.TryHandleAsync(context, new InvalidOperationException("secret connection detail"), CancellationToken.None);

        Assert.True(handled);
        Assert.Equal(StatusCodes.Status500InternalServerError, context.Response.StatusCode);
        Assert.StartsWith("application/problem+json", context.Response.ContentType, StringComparison.Ordinal);

        var text = System.Text.Encoding.UTF8.GetString(body.ToArray());
        Assert.DoesNotContain("secret", text, StringComparison.Ordinal);
        using var json = JsonDocument.Parse(text);
        Assert.Equal(ErrorCodes.Unexpected, json.RootElement.GetProperty("code").GetString());
        Assert.Equal(500, json.RootElement.GetProperty("status").GetInt32());
    }

    [Fact]
    public async Task A_body_over_the_size_limit_is_the_bare_400_validation_failed()
    {
        var handler = new ApiExceptionHandler(NullLogger<ApiExceptionHandler>.Instance);
        var context = new DefaultHttpContext();
        await using var body = new MemoryStream();
        context.Response.Body = body;

        var handled = await handler.TryHandleAsync(
            context, new BadHttpRequestException("Request body too large.", StatusCodes.Status413PayloadTooLarge), CancellationToken.None);

        Assert.True(handled);
        Assert.Equal(StatusCodes.Status400BadRequest, context.Response.StatusCode);
        using var json = JsonDocument.Parse(body.ToArray());
        Assert.Equal(ErrorCodes.ValidationFailed, json.RootElement.GetProperty("code").GetString());
        Assert.False(json.RootElement.TryGetProperty("errors", out var errors) && errors.ValueKind != JsonValueKind.Null);
    }

    // Kestrel cuts a JSON body over [RequestSizeLimit] off while it is read and the JSON formatter lets the 413 through, so the
    // handler, not InvalidModelStateResponseFactory, is where a long paste on reject must become "too long" under the comment.
    [Fact]
    public async Task A_body_over_the_size_limit_of_reject_is_comment_too_long_on_comment()
    {
        using var factory = ApiFactory.Shared();

        var json = await HandleOverSizeAsync(factory, "api/public/estimates/{token}/reject", 16 * 1024 + 1);

        Assert.Equal(ErrorCodes.ValidationFailed, json.RootElement.GetProperty("code").GetString());
        var error = Assert.Single(json.RootElement.GetProperty("errors").EnumerateArray());
        Assert.Equal(("comment", ErrorCodes.EstimateCommentTooLong), (error.GetProperty("field").GetString(), error.GetProperty("code").GetString()));
    }

    [Fact]
    public async Task A_body_over_the_size_limit_of_the_Invoice_reject_is_invoice_comment_too_long_on_comment()
    {
        using var factory = ApiFactory.Shared();

        var json = await HandleOverSizeAsync(factory, "api/public/invoices/{token}/reject", 16 * 1024 + 1);

        Assert.Equal(ErrorCodes.ValidationFailed, json.RootElement.GetProperty("code").GetString());
        var error = Assert.Single(json.RootElement.GetProperty("errors").EnumerateArray());
        Assert.Equal(("comment", ErrorCodes.InvoiceCommentTooLong), (error.GetProperty("field").GetString(), error.GetProperty("code").GetString()));
    }

    [Theory]
    [InlineData("api/public/estimates/{token}/approve")]
    [InlineData("api/public/estimates/{token}")]
    public async Task A_body_over_the_size_limit_of_an_endpoint_without_a_field_error_stays_the_bare_validation_failed(string route)
    {
        using var factory = ApiFactory.Shared();

        var json = await HandleOverSizeAsync(factory, route, 16 * 1024 + 1);

        Assert.Equal(ErrorCodes.ValidationFailed, json.RootElement.GetProperty("code").GetString());
        Assert.False(json.RootElement.TryGetProperty("errors", out var errors) && errors.ValueKind != JsonValueKind.Null);
    }

    private static async Task<JsonDocument> HandleOverSizeAsync(ApiFactory factory, string route, long contentLength)
    {
        var endpoint = factory.Services.GetRequiredService<EndpointDataSource>().Endpoints
            .OfType<RouteEndpoint>()
            .First(candidate => candidate.RoutePattern.RawText == route);
        var context = new DefaultHttpContext();
        context.SetEndpoint(endpoint);
        context.Request.ContentLength = contentLength;
        await using var body = new MemoryStream();
        context.Response.Body = body;
        var handler = new ApiExceptionHandler(NullLogger<ApiExceptionHandler>.Instance);

        var handled = await handler.TryHandleAsync(
            context, new BadHttpRequestException("Request body too large.", StatusCodes.Status413PayloadTooLarge), CancellationToken.None);

        Assert.True(handled);
        Assert.Equal(StatusCodes.Status400BadRequest, context.Response.StatusCode);
        return JsonDocument.Parse(body.ToArray());
    }
}