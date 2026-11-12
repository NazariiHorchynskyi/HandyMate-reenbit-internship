using Microsoft.AspNetCore.Identity;

using ServiceProvider.Application.Auth;

namespace ServiceProvider.Infrastructure.Identity;

/// <summary>Identity options for sign-up and sign-in.</summary>
public static class IdentityOptionsSetup
{
    public static void Configure(IdentityOptions options)
    {
        ArgumentNullException.ThrowIfNull(options);

        // D2. Identity's defaults also require a lowercase letter and a special character; D2 does not.
        options.Password.RequiredLength = PasswordPolicy.MinLength;
        options.Password.RequireUppercase = PasswordPolicy.RequireUppercase;
        options.Password.RequireDigit = PasswordPolicy.RequireDigit;
        options.Password.RequireLowercase = PasswordPolicy.RequireLowercase;
        options.Password.RequireNonAlphanumeric = PasswordPolicy.RequireNonAlphanumeric;
        options.Password.RequiredUniqueChars = 1;

        options.User.RequireUniqueEmail = true;

        // Email confirmation and password reset links each use their own provider (60 minutes);
        // every other token keeps Identity's default.
        options.Tokens.EmailConfirmationTokenProvider = EmailConfirmationTokenProvider.ProviderName;
        options.Tokens.PasswordResetTokenProvider = PasswordResetTokenProvider.ProviderName;

        // The email is used as the user name. Identity's default character list rejects valid emails
        // such as o'brien@example.com; an empty list turns that check off (the email format is checked instead).
        options.User.AllowedUserNameCharacters = string.Empty;
    }
}