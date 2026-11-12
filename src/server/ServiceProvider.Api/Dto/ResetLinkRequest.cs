namespace ServiceProvider.Api.Dto;

/// <summary>Body of <c>POST /api/auth/reset-password/check</c>: the two values from the reset link.</summary>
/// <param name="UserId">The <c>userId</c> from the link.</param>
/// <param name="Token">The <c>token</c> from the link.</param>
/// <remarks>
/// Nullable and not a Guid on purpose: a missing, cut or edited value is a link that does not work
/// (<c>auth.reset_link_invalid</c>), the same answer as for an expired link.
/// </remarks>
public sealed record ResetLinkRequest(string? UserId, string? Token)
{
    // The token is a secret: it must never end up in logs through the generated ToString.
    public override string ToString() => nameof(ResetLinkRequest);
}