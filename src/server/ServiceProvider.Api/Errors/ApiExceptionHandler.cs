using Microsoft.AspNetCore.Diagnostics;

using ServiceProvider.Api.Dto;

namespace ServiceProvider.Api.Errors;

/// <summary>
/// Turns any unhandled exception into a 500 problem response without leaking details; the exception is only logged. A body
/// over the size limit of its endpoint is the one exception that is the client's: 400 <c>validation.failed</c>, with the field
/// error of an endpoint marked <see cref="OverSizeLimitFieldErrorAttribute"/> (reject's <c>estimate.comment_too_long</c> on
/// <c>comment</c>), bare on any other.
/// </summary>
internal sealed partial class ApiExceptionHandler(ILogger<ApiExceptionHandler> logger) : IExceptionHandler
{
    private const string ProblemContentType = "application/problem+json";

    public async ValueTask<bool> TryHandleAsync(HttpContext httpContext, Exception exception, CancellationToken cancellationToken)
    {
        ApiProblemDetails problem;

        // A JSON body over the endpoint's [RequestSizeLimit] (or the server's default) fails while it is read, and the JSON
        // formatter lets that through instead of adding a model error. It gets the same answer as InvalidModelStateResponseFactory
        // gives a form over the limit (the logo upload, which does not come here): the endpoint's field error, or the bare one.
        if (exception is BadHttpRequestException { StatusCode: StatusCodes.Status413PayloadTooLarge })
        {
            problem = DependencyInjection.OverSizeLimitFieldError(httpContext) is { } fieldError
                ? ApiProblems.ValidationFailed([fieldError])
                : ApiProblems.ValidationFailed();
        }
        else
        {
            LogUnhandledException(exception);
            problem = new ApiProblemDetails(
                Type: "https://datatracker.ietf.org/doc/html/rfc9110#section-15.6.1",
                Title: "An unexpected error occurred.",
                Status: StatusCodes.Status500InternalServerError,
                Code: ErrorCodes.Unexpected);
        }

        httpContext.Response.StatusCode = problem.Status;
        await httpContext.Response.WriteAsJsonAsync(problem, options: null, ProblemContentType, cancellationToken);
        return true;
    }

    [LoggerMessage(Level = LogLevel.Error, Message = "Unhandled exception")]
    private partial void LogUnhandledException(Exception exception);
}