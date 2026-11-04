using Microsoft.AspNetCore.Diagnostics;

using ServiceProvider.Api.Dto;

namespace ServiceProvider.Api.Errors;

/// <summary>Turns any unhandled exception into a 500 problem response without leaking details; the exception is only logged.</summary>
internal sealed partial class ApiExceptionHandler(ILogger<ApiExceptionHandler> logger) : IExceptionHandler
{
    private const string ProblemContentType = "application/problem+json";

    public async ValueTask<bool> TryHandleAsync(HttpContext httpContext, Exception exception, CancellationToken cancellationToken)
    {
        LogUnhandledException(exception);

        var problem = new ApiProblemDetails(
            Type: "https://datatracker.ietf.org/doc/html/rfc9110#section-15.6.1",
            Title: "An unexpected error occurred.",
            Status: StatusCodes.Status500InternalServerError,
            Code: ErrorCodes.Unexpected);

        httpContext.Response.StatusCode = problem.Status;
        await httpContext.Response.WriteAsJsonAsync(problem, options: null, ProblemContentType, cancellationToken);
        return true;
    }

    [LoggerMessage(Level = LogLevel.Error, Message = "Unhandled exception")]
    private partial void LogUnhandledException(Exception exception);
}