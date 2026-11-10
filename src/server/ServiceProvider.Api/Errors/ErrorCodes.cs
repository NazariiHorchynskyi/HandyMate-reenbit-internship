using System.Reflection;

using ServiceProvider.Application.Auth;

namespace ServiceProvider.Api.Errors;

/// <summary>
/// Stable machine-readable error codes returned in the <c>code</c> field of error responses.
/// The string value is the public contract with the client: never rename a shipped code.
/// </summary>
internal static class ErrorCodes
{
    /// <summary>An unhandled server error.</summary>
    public const string Unexpected = "server.unexpected";

    /// <summary>The access token is missing, expired or invalid; the client refreshes it or signs in again.</summary>
    public const string Unauthorized = "auth.unauthorized";

    /// <summary>The request body or its fields are invalid; per-field codes are in <c>errors</c>.</summary>
    public const string ValidationFailed = "validation.failed";

    /// <summary>Too many requests from this client; try again later.</summary>
    public const string RateLimitExceeded = "rate_limit.exceeded";

    /// <summary>
    /// The record does not exist or belongs to another Provider; the two cases are never told apart
    /// (Design Note 1.3-T5, decision 5).
    /// </summary>
    public const string NotFound = "resource.not_found";

    // Auth codes are produced by Application handlers; the strings are defined once, in AuthErrorCodes.

    /// <summary>The email is empty, too long or not a valid address (field error).</summary>
    public const string EmailInvalid = AuthErrorCodes.EmailInvalid;

    /// <summary>The password breaks D2 or is too long (field error).</summary>
    public const string PasswordTooWeak = AuthErrorCodes.PasswordTooWeak;

    /// <summary>The account could not be created; never says that the email is registered (D6).</summary>
    public const string SignUpFailed = AuthErrorCodes.SignUpFailed;

    /// <summary>The email confirmation link is wrong, changed or expired; the client offers to send a new one.</summary>
    public const string ConfirmationLinkInvalid = AuthErrorCodes.ConfirmationLinkInvalid;

    /// <summary>Wrong email or password, never saying which one (D6).</summary>
    public const string InvalidCredentials = AuthErrorCodes.InvalidCredentials;

    /// <summary>The refresh token is unknown, expired, revoked or already used; sign in again.</summary>
    public const string RefreshTokenInvalid = AuthErrorCodes.RefreshTokenInvalid;

    /// <summary>The password reset link is wrong, changed, expired or already used; the client offers to request a new one.</summary>
    public const string ResetLinkInvalid = AuthErrorCodes.ResetLinkInvalid;

    /// <summary>Every code above, published in the OpenAPI document.</summary>
    public static IReadOnlyList<string> All { get; } = typeof(ErrorCodes)
        .GetFields(BindingFlags.Public | BindingFlags.Static)
        .Where(field => field.IsLiteral)
        .Select(field => (string)field.GetRawConstantValue()!)
        .ToArray();
}