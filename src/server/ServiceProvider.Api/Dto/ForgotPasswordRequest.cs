namespace ServiceProvider.Api.Dto;

/// <summary>Body of <c>POST /api/auth/forgot-password</c>.</summary>
/// <param name="Email">The email of the account.</param>
/// <remarks>Nullable, so a missing email gets the same <c>202</c> as any other request, not a model binding error.</remarks>
public sealed record ForgotPasswordRequest(string? Email)
{
    // The email is personal data: it must never end up in logs through the generated ToString.
    public override string ToString() => nameof(ForgotPasswordRequest);
}