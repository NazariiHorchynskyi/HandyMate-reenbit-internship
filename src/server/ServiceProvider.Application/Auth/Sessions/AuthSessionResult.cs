namespace ServiceProvider.Application.Auth.Sessions;

/// <summary>Outcome of sign-in or refresh: a session, or one error code (no field errors: D6).</summary>
public sealed class AuthSessionResult
{
    private AuthSessionResult(AuthSession? session, string? errorCode)
    {
        Session = session;
        ErrorCode = errorCode;
    }

    public AuthSession? Session { get; }

    /// <summary>A code from <see cref="AuthErrorCodes"/>; null on success.</summary>
    public string? ErrorCode { get; }

    public bool Succeeded => Session is not null;

    public static AuthSessionResult Success(AuthSession session) => new(session, null);

    public static AuthSessionResult Failure(string errorCode) => new(null, errorCode);
}