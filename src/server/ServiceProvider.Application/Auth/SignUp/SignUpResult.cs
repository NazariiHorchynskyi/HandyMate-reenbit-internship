namespace ServiceProvider.Application.Auth.SignUp;

/// <summary>Outcome of sign-up: a response, or expected errors (not exceptions) that the API maps to ProblemDetails.</summary>
public sealed class SignUpResult
{
    private SignUpResult(SignUpResponse? response, IReadOnlyList<SignUpError> errors)
    {
        Response = response;
        Errors = errors;
    }

    public SignUpResponse? Response { get; }

    public IReadOnlyList<SignUpError> Errors { get; }

    public bool Succeeded => Response is not null;

    public static SignUpResult Success(SignUpResponse response) => new(response, []);

    public static SignUpResult Failure(params SignUpError[] errors) => new(null, errors);
}

/// <param name="Code">A code from <see cref="AuthErrorCodes"/>.</param>
/// <param name="Field">The request field the error belongs to, or null for the whole request.</param>
public sealed record SignUpError(string Code, string? Field = null);