using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace ServiceProvider.Infrastructure.Identity;

/// <summary>
/// The token provider used only for password reset links (Story 1.4), with its own 60-minute lifespan; every other token
/// keeps Identity's default provider and options. Same pattern as <see cref="EmailConfirmationTokenProvider"/>.
/// </summary>
/// <remarks>
/// Single use comes from the security stamp inside the token: a successful reset changes the stamp, so the used link and
/// every other open reset link stop working. The provider name is part of the data-protection purpose of the token, so a
/// token from this provider is not valid for another provider, and the other way round.
/// </remarks>
public sealed class PasswordResetTokenProvider(
    IDataProtectionProvider dataProtectionProvider,
    IOptions<PasswordResetTokenProviderOptions> options,
    ILogger<DataProtectorTokenProvider<ApplicationUser>> logger)
    : DataProtectorTokenProvider<ApplicationUser>(dataProtectionProvider, options, logger)
{
    /// <summary>The name under which Identity knows this provider (<c>IdentityOptions.Tokens</c>).</summary>
    public const string ProviderName = "PasswordReset";

    /// <summary>
    /// How long a reset link works (Story 1.4). A constant on purpose, not a setting:
    /// configuration must not be able to make links live longer.
    /// </summary>
    public static readonly TimeSpan Lifespan = TimeSpan.FromMinutes(60);
}

/// <summary>Options of <see cref="PasswordResetTokenProvider"/>. Separate from <see cref="DataProtectionTokenProviderOptions"/>, which stays at Identity's default for every other token.</summary>
public sealed class PasswordResetTokenProviderOptions : DataProtectionTokenProviderOptions
{
    public PasswordResetTokenProviderOptions()
    {
        Name = PasswordResetTokenProvider.ProviderName;
        TokenLifespan = PasswordResetTokenProvider.Lifespan;
    }
}