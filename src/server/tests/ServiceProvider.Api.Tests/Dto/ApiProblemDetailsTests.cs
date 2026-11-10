using System.Text.Json;

using ServiceProvider.Api.Dto;
using ServiceProvider.Api.Errors;

namespace ServiceProvider.Api.Tests.Dto;

public sealed class ApiProblemDetailsTests
{
    [Fact]
    public void Errors_are_omitted_when_there_are_none()
    {
        var withoutList = Serialize(new ApiProblemDetails("type", "title", 400, ErrorCodes.ValidationFailed));
        var withEmptyList = Serialize(new ApiProblemDetails("type", "title", 400, ErrorCodes.ValidationFailed, []));

        Assert.False(withoutList.TryGetProperty("errors", out _));
        Assert.False(withEmptyList.TryGetProperty("errors", out _));
    }

    [Fact]
    public void Field_errors_are_written_with_field_and_code()
    {
        var json = Serialize(new ApiProblemDetails(
            "type", "title", 400, ErrorCodes.ValidationFailed, [new ApiFieldError("password", ErrorCodes.PasswordTooWeak)]));

        var error = Assert.Single(json.GetProperty("errors").EnumerateArray().ToArray());
        Assert.Equal("password", error.GetProperty("field").GetString());
        Assert.Equal("auth.password_too_weak", error.GetProperty("code").GetString());
    }

    // The same defaults ASP.NET Core uses for responses (camelCase).
    private static JsonElement Serialize(ApiProblemDetails problem) =>
        JsonSerializer.SerializeToElement(problem, JsonSerializerOptions.Web);
}