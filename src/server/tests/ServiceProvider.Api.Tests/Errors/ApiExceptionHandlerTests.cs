using System.Text.Json;

using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Logging.Abstractions;

using ServiceProvider.Api.Errors;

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
}