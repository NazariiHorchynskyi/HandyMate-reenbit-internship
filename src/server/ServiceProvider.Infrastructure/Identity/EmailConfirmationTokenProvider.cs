using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace ServiceProvider.Infrastructure.Identity;

/// <summary>
/// The token provider used only for email confirmation links. It has its own lifespan, so the 60 minutes of these links
/// are not applied to other tokens through Identity's default options (password reset, Story 1.4, has its own <see cref="PasswordResetTokenProvider"/>).
/// </summary>
/// <remarks>
/// The provider name is part of the data-protection purpose of the token, so a token from this provider is
/// not valid for another provider, and the other way round.
/// </remarks>
public sealed class EmailConfirmationTokenProvider(
    IDataProtectionProvider dataProtectionProvider,
    IOptions<EmailConfirmationTokenProviderOptions> options,
    ILogger<DataProtectorTokenProvider<ApplicationUser>> logger)
    : DataProtectorTokenProvider<ApplicationUser>(dataProtectionProvider, options, logger)
{
    /// <summary>The name under which Identity knows this provider (<c>IdentityOptions.Tokens</c>).</summary>
    public const string ProviderName = "EmailConfirmation";

    /// <summary>
    /// How long a confirmation link works (team decision). A constant on purpose, not a setting:
    /// configuration must not be able to make links live longer.
    /// </summary>
    public static readonly TimeSpan Lifespan = TimeSpan.FromMinutes(60);
}

/// <summary>Options of <see cref="EmailConfirmationTokenProvider"/>. Separate from <see cref="DataProtectionTokenProviderOptions"/>, which stays at Identity's default for every other token.</summary>
public sealed class EmailConfirmationTokenProviderOptions : DataProtectionTokenProviderOptions
{
    public EmailConfirmationTokenProviderOptions()
    {
        Name = EmailConfirmationTokenProvider.ProviderName;
        TokenLifespan = EmailConfirmationTokenProvider.Lifespan;
    }
}