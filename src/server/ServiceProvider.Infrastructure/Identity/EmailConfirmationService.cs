using Microsoft.AspNetCore.Identity;

using ServiceProvider.Application.Auth;

namespace ServiceProvider.Infrastructure.Identity;

/// <summary>Creates and checks email confirmation tokens with Identity's <see cref="UserManager{TUser}"/>.</summary>
/// <remarks>The token is a secret: it is never logged here.</remarks>
public sealed class EmailConfirmationService(UserManager<ApplicationUser> userManager) : IEmailConfirmationService
{
    public async Task<ConfirmationToken?> CreateTokenAsync(string email, CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();

        var user = await userManager.FindByEmailAsync(email);
        if (user is null || user.EmailConfirmed)
        {
            return null;
        }

        var token = await userManager.GenerateEmailConfirmationTokenAsync(user);

        return new ConfirmationToken(user.Id, token);
    }

    public async Task<bool> ConfirmAsync(Guid userId, string token, CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();

        var user = await userManager.FindByIdAsync(userId.ToString());
        if (user is null)
        {
            return false;
        }

        // Checked before ConfirmEmailAsync, never after: Identity sets EmailConfirmed on this object first and saves
        // afterwards, so after a failed save the flag would be true here although nothing was stored.
        if (user.EmailConfirmed)
        {
            return true;
        }

        var result = await userManager.ConfirmEmailAsync(user, token);

        return result.Succeeded;
    }
}