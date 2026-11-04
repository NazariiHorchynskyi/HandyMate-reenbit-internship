using Microsoft.AspNetCore.Mvc;

using ServiceProvider.Api.Dto;

namespace ServiceProvider.Api.Errors;

/// <summary>Builds the expected (non-exception) error responses, so each status has one type, title and content type.</summary>
internal static class ApiProblems
{
    public const string ContentType = "application/problem+json";

    /// <summary>400 <see cref="ErrorCodes.ValidationFailed"/>, with the field errors if there are any.</summary>
    public static ApiProblemDetails ValidationFailed(IReadOnlyList<ApiFieldError>? fieldErrors = null) => new(
        Type: "https://datatracker.ietf.org/doc/html/rfc9110#section-15.5.1",
        Title: "The request is invalid.",
        Status: StatusCodes.Status400BadRequest,
        Code: ErrorCodes.ValidationFailed,
        Errors: fieldErrors);

    /// <summary>Wraps a problem in an MVC result with its status and the problem content type.</summary>
    public static ObjectResult ToResult(ApiProblemDetails problem)
    {
        ArgumentNullException.ThrowIfNull(problem);

        var result = new ObjectResult(problem) { StatusCode = problem.Status };
        result.ContentTypes.Add(ContentType);
        return result;
    }
}