namespace ServiceProvider.Api.Dto;

/// <summary>Body of <c>POST /api/auth/change-password</c>.</summary>
/// <param name="CurrentPassword">The password the user signs in with now.</param>
/// <param name="NewPassword">At least 8 characters, with a capital letter and a digit (D2), and not the current one.</param>
/// <remarks>
/// Nullable on purpose: a missing current password is the field error <c>auth.current_password_wrong</c> and a missing
/// new password is <c>auth.password_too_weak</c> on <c>newPassword</c>, not a generic model binding error. The user is
/// the one in the access token: the body carries no id.
/// </remarks>
public sealed record ChangePasswordRequest(string? CurrentPassword, string? NewPassword)
{
    // Neither password may end up in logs through the generated ToString.
    public override string ToString() => nameof(ChangePasswordRequest);
}