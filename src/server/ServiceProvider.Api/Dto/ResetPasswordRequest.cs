namespace ServiceProvider.Api.Dto;

/// <summary>Body of <c>POST /api/auth/reset-password</c>.</summary>
/// <param name="UserId">The <c>userId</c> from the reset link.</param>
/// <param name="Token">The <c>token</c> from the reset link.</param>
/// <param name="NewPassword">At least 8 characters, with a capital letter and a digit (D2).</param>
/// <remarks>
/// Nullable on purpose: a missing link value is <c>auth.reset_link_invalid</c> and a missing password is the field error
/// <c>auth.password_too_weak</c> on <c>newPassword</c>, not a generic model binding error.
/// </remarks>
public sealed record ResetPasswordRequest(string? UserId, string? Token, string? NewPassword)
{
    // Neither the token nor the password may end up in logs through the generated ToString.
    public override string ToString() => nameof(ResetPasswordRequest);
}