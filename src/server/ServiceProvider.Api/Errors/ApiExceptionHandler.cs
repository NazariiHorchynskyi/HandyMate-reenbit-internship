using Microsoft.AspNetCore.Diagnostics;

using ServiceProvider.Api.Dto;

namespace ServiceProvider.Api.Errors;

/// <summary>
/// Turns any unhandled exception into a 500 problem response without leaking details; the exception is only logged. A body
/// over the size limit of its endpoint is the one exception that is the client's: the bare 400 <c>validation.failed</c>.
/// </summary>
internal sealed partial class ApiExceptionHandler(ILogger<ApiExceptionHandler> logger) : IExceptionHandler
{
    private const string ProblemContentType = "application/problem+json";

    public async ValueTask<bool> TryHandleAsync(HttpContext httpContext, Exception exception, CancellationToken cancellationToken)
    {
        ApiProblemDetails problem;

        // A JSON body over the endpoint's [RequestSizeLimit] (or the server's default) fails while it is read, and the JSON
        // formatter lets that through instead of adding a model error. It is answered as an unreadable body. A form over the
        // limit (the logo upload) does not come here: InvalidModelStateResponseFactory answers it.
        if (exception is BadHttpRequestException { StatusCode: StatusCodes.Status413PayloadTooLarge })
        {
            problem = ApiProblems.ValidationFailed();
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