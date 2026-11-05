using System.Text.Json.Serialization;

namespace ServiceProvider.Api.Dto;

/// <summary>Error body (RFC 9457 problem details) with the stable <see cref="Errors.ErrorCodes"/> code. Nothing else is exposed.</summary>
/// <param name="Type">URI identifying the problem type.</param>
/// <param name="Title">Short, human-readable summary.</param>
/// <param name="Status">HTTP status code.</param>
/// <param name="Code">Stable machine-readable error code.</param>
public sealed record ApiProblemDetails(string Type, string Title, [property: JsonNumberHandling(JsonNumberHandling.Strict)] int Status, string Code);