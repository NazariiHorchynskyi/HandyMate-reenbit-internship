using System.Reflection;

namespace ServiceProvider.Api.Errors;

/// <summary>
/// Stable machine-readable error codes returned in the <c>code</c> field of error responses.
/// The string value is the public contract with the client: never rename a shipped code.
/// </summary>
internal static class ErrorCodes
{
    /// <summary>An unhandled server error.</summary>
    public const string Unexpected = "server.unexpected";

    /// <summary>Wrong email or password. No producer until sign-in is built (Story 1.3).</summary>
    public const string InvalidCredentials = "auth.invalid_credentials";

    /// <summary>Every code above, published in the OpenAPI document.</summary>
    public static IReadOnlyList<string> All { get; } = typeof(ErrorCodes)
        .GetFields(BindingFlags.Public | BindingFlags.Static)
        .Where(field => field.IsLiteral)
        .Select(field => (string)field.GetRawConstantValue()!)
        .ToArray();
}