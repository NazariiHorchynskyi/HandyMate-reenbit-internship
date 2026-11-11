namespace ServiceProvider.Api.Dto;

/// <summary>Body of <c>POST /api/auth/sign-in</c>.</summary>
/// <param name="Email">The sign-in email.</param>
/// <param name="Password">The password.</param>
/// <remarks>Nullable, so a missing field is the generic <c>auth.invalid_credentials</c>, not a model binding error.</remarks>
public sealed record SignInRequest(string? Email, string? Password)
{
    // The password and the email must never end up in logs through the generated ToString.
    public override string ToString() => nameof(SignInRequest);
}