namespace ServiceProvider.Api.Configuration;

/// <summary>
/// Sign-in attempts allowed per client IP in a fixed window. It slows down password guessing and checking which
/// emails are registered (D6). Set per environment, e.g. <c>RateLimiting__SignIn__PermitLimit</c> and
/// <c>RateLimiting__SignIn__Window</c> (<c>00:15:00</c>).
/// </summary>
internal sealed class SignInRateLimitSettings : FixedWindowRateLimitSettings
{
    public const string SectionName = "RateLimiting:SignIn";
    public const string PolicyName = "sign-in";
}