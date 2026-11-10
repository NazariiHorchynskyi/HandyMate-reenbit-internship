using System.Text.Json.Serialization;

namespace ServiceProvider.Api.Dto;

/// <summary>Error body (RFC 9457 problem details) with the stable <see cref="Errors.ErrorCodes"/> code. Nothing else is exposed.</summary>
/// <param name="Type">URI identifying the problem type.</param>
/// <param name="Title">Short, human-readable summary.</param>
/// <param name="Status">HTTP status code.</param>
/// <param name="Code">Stable machine-readable error code.</param>
/// <param name="Errors">Errors of single request fields, so a form can show each one under its field. Omitted when there are none.</param>
public sealed record ApiProblemDetails(
    string Type,
    string Title,
    [property: JsonNumberHandling(JsonNumberHandling.Strict)] int Status,
    string Code,
    IReadOnlyList<ApiFieldError>? Errors = null)
{
    /// <summary>Errors of single request fields, so a form can show each one under its field. Omitted when there are none.</summary>
    /// <remarks>Only for input format errors; never for an existing email or wrong credentials (D6).</remarks>
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public IReadOnlyList<ApiFieldError>? Errors { get; init; } = Errors is { Count: > 0 } ? Errors : null;
}

/// <summary>An error of one request field.</summary>
/// <param name="Field">Request field name as sent by the client, e.g. <c>password</c>.</param>
/// <param name="Code">Stable machine-readable error code.</param>
public sealed record ApiFieldError(string Field, string Code);