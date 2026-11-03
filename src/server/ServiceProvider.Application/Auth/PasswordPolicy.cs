namespace ServiceProvider.Application.Auth;

/// <summary>
/// Password rules from client decision D2 (meeting 2026-10-30): at least 8 characters, with at least one
/// capital letter and one digit. Lowercase letters and special characters are allowed but not required.
/// The single source for these rules: Identity options and sign-up validation are built from it.
/// </summary>
public static class PasswordPolicy
{
    public const int MinLength = 8;

    /// <summary>Upper bound so a huge password cannot make hashing expensive. Not a client rule.</summary>
    public const int MaxLength = 128;

    public const bool RequireUppercase = true;
    public const bool RequireDigit = true;
    public const bool RequireLowercase = false;
    public const bool RequireNonAlphanumeric = false;

    /// <summary>Checks the rules above the same way Identity's PasswordValidator does (ASCII A–Z and 0–9).</summary>
    public static bool IsSatisfiedBy(string? password) =>
        password is { Length: >= MinLength and <= MaxLength }
        && (!RequireUppercase || password.Any(char.IsAsciiLetterUpper))
        && (!RequireDigit || password.Any(char.IsAsciiDigit));
}