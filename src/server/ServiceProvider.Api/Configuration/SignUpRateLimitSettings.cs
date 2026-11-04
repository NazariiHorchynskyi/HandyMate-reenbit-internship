namespace ServiceProvider.Api.Configuration;

/// <summary>
/// Sign-up attempts allowed per client IP in a fixed window. It slows down checking which emails are registered (D6).
/// Set per environment, e.g. <c>RateLimiting__SignUp__PermitLimit</c> and <c>RateLimiting__SignUp__Window</c> (<c>00:15:00</c>).
/// </summary>
internal sealed class SignUpRateLimitSettings : FixedWindowRateLimitSettings
{
    public const string SectionName = "RateLimiting:SignUp";
    public const string PolicyName = "sign-up";
}