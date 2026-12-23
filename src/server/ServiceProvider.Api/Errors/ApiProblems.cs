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

    /// <summary>400 with a single code and no field errors, e.g. <see cref="ErrorCodes.SignUpFailed"/>.</summary>
    public static ApiProblemDetails BadRequest(string code) => new(
        Type: "https://datatracker.ietf.org/doc/html/rfc9110#section-15.5.1",
        Title: "The request could not be completed.",
        Status: StatusCodes.Status400BadRequest,
        Code: code);

    /// <summary>
    /// 401: <see cref="ErrorCodes.Unauthorized"/> (no valid access token) by default, or a sign-in code such as
    /// <see cref="ErrorCodes.InvalidCredentials"/> or <see cref="ErrorCodes.RefreshTokenInvalid"/>.
    /// </summary>
    public static ApiProblemDetails Unauthorized(string code = ErrorCodes.Unauthorized) => new(
        Type: "https://datatracker.ietf.org/doc/html/rfc9110#section-15.5.2",
        Title: "Sign in to continue.",
        Status: StatusCodes.Status401Unauthorized,
        Code: code);

    /// <summary>
    /// 404 <see cref="ErrorCodes.NotFound"/>: the same body for a missing record and another Provider's record,
    /// so the API never confirms that an id exists.
    /// </summary>
    public static ApiProblemDetails NotFound() => new(
        Type: "https://datatracker.ietf.org/doc/html/rfc9110#section-15.5.5",
        Title: "The resource was not found.",
        Status: StatusCodes.Status404NotFound,
        Code: ErrorCodes.NotFound);

    /// <summary>
    /// 409 <see cref="ErrorCodes.ChangedElsewhere"/>: the record was changed by another save after the client read it.
    /// </summary>
    public static ApiProblemDetails Conflict() => new(
        Type: "https://datatracker.ietf.org/doc/html/rfc9110#section-15.5.10",
        Title: "The resource was changed elsewhere.",
        Status: StatusCodes.Status409Conflict,
        Code: ErrorCodes.ChangedElsewhere);

    /// <summary>409 <see cref="ErrorCodes.EstimateAlreadyExists"/>: the Job already has an Estimate; nothing was saved.</summary>
    public static ApiProblemDetails EstimateAlreadyExists() => new(
        Type: "https://datatracker.ietf.org/doc/html/rfc9110#section-15.5.10",
        Title: "This job already has an estimate.",
        Status: StatusCodes.Status409Conflict,
        Code: ErrorCodes.EstimateAlreadyExists);

    /// <summary>409 <see cref="ErrorCodes.InvoiceAlreadyExists"/>: the Job already has an Invoice; nothing was saved.</summary>
    public static ApiProblemDetails InvoiceAlreadyExists() => new(
        Type: "https://datatracker.ietf.org/doc/html/rfc9110#section-15.5.10",
        Title: "This job already has an invoice.",
        Status: StatusCodes.Status409Conflict,
        Code: ErrorCodes.InvoiceAlreadyExists);

    /// <summary>404 <see cref="ErrorCodes.EstimateLinkExpired"/>: the same body for an unknown token, a badly shaped one, a deleted Estimate and an expired Draft link.</summary>
    public static ApiProblemDetails EstimateLinkExpired() => new(
        Type: "https://datatracker.ietf.org/doc/html/rfc9110#section-15.5.5",
        Title: "This estimate link has expired or does not exist.",
        Status: StatusCodes.Status404NotFound,
        Code: ErrorCodes.EstimateLinkExpired);

    /// <summary>410 <see cref="ErrorCodes.EstimateCanceled"/>: the Estimate was canceled; the answer holds no Estimate data.</summary>
    public static ApiProblemDetails EstimateCanceled() => new(
        Type: "https://datatracker.ietf.org/doc/html/rfc9110#section-15.5.11",
        Title: "This estimate was canceled.",
        Status: StatusCodes.Status410Gone,
        Code: ErrorCodes.EstimateCanceled);

    /// <summary>404 <see cref="ErrorCodes.InvoiceLinkExpired"/>: the same body for an unknown token, a badly shaped one, a deleted Invoice and an expired or missing link on a Pending one.</summary>
    public static ApiProblemDetails InvoiceLinkExpired() => new(
        Type: "https://datatracker.ietf.org/doc/html/rfc9110#section-15.5.5",
        Title: "This invoice link has expired or does not exist.",
        Status: StatusCodes.Status404NotFound,
        Code: ErrorCodes.InvoiceLinkExpired);

    /// <summary>410 <see cref="ErrorCodes.InvoiceCanceled"/>: the Invoice was canceled; the answer holds no Invoice data.</summary>
    public static ApiProblemDetails InvoiceCanceled() => new(
        Type: "https://datatracker.ietf.org/doc/html/rfc9110#section-15.5.11",
        Title: "This invoice was canceled.",
        Status: StatusCodes.Status410Gone,
        Code: ErrorCodes.InvoiceCanceled);

    /// <summary>409 <see cref="ErrorCodes.InvoiceAlreadyAnswered"/>: the Customer already answered the Invoice (paid or rejected it); nothing changed. Only <c>invoiceAnswer</c> says more.</summary>
    public static ApiProblemDetails InvoiceAlreadyAnswered(ApiInvoiceAnswer answer) => new(
        Type: "https://datatracker.ietf.org/doc/html/rfc9110#section-15.5.10",
        Title: "This invoice was already answered.",
        Status: StatusCodes.Status409Conflict,
        Code: ErrorCodes.InvoiceAlreadyAnswered,
        InvoiceAnswer: answer);

    /// <summary>409 <see cref="ErrorCodes.EstimateAlreadyAnswered"/>: the Customer already answered the Estimate; nothing changed. Only <c>answer</c> says more.</summary>
    public static ApiProblemDetails EstimateAlreadyAnswered(ApiEstimateAnswer answer) => new(
        Type: "https://datatracker.ietf.org/doc/html/rfc9110#section-15.5.10",
        Title: "This estimate was already answered.",
        Status: StatusCodes.Status409Conflict,
        Code: ErrorCodes.EstimateAlreadyAnswered,
        Answer: answer);

    /// <summary>
    /// 409 <see cref="ErrorCodes.CustomerDuplicatePhone"/>: another Customer of the same Provider has one of the phone
    /// numbers. A warning; nothing was saved. The title carries no name, only <c>duplicate</c> does.
    /// </summary>
    public static ApiProblemDetails DuplicatePhone(ApiDuplicateCustomer duplicate) => new(
        Type: "https://datatracker.ietf.org/doc/html/rfc9110#section-15.5.10",
        Title: "Another customer already has this phone number.",
        Status: StatusCodes.Status409Conflict,
        Code: ErrorCodes.CustomerDuplicatePhone,
        Duplicate: duplicate);

    /// <summary>409 <see cref="ErrorCodes.CustomerCannotBeDeleted"/>: the Customer has a Job or is archived; nothing was deleted.</summary>
    public static ApiProblemDetails CustomerCannotBeDeleted() => new(
        Type: "https://datatracker.ietf.org/doc/html/rfc9110#section-15.5.10",
        Title: "This customer can't be deleted.",
        Status: StatusCodes.Status409Conflict,
        Code: ErrorCodes.CustomerCannotBeDeleted);

    /// <summary>429 <see cref="ErrorCodes.RateLimitExceeded"/>.</summary>
    public static ApiProblemDetails TooManyRequests() => new(
        Type: "https://datatracker.ietf.org/doc/html/rfc6585#section-4",
        Title: "Too many requests. Try again later.",
        Status: StatusCodes.Status429TooManyRequests,
        Code: ErrorCodes.RateLimitExceeded);

    /// <summary>Wraps a problem in an MVC result with its status and the problem content type.</summary>
    public static ObjectResult ToResult(ApiProblemDetails problem)
    {
        ArgumentNullException.ThrowIfNull(problem);

        var result = new ObjectResult(problem) { StatusCode = problem.Status };
        result.ContentTypes.Add(ContentType);
        return result;
    }
}