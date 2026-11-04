namespace ServiceProvider.Infrastructure.Tests.Email;

/// <summary>A test that needs a running Mailpit; skipped unless <c>TEST_MAILPIT_SMTP</c> (host:port) and <c>TEST_MAILPIT_URL</c> are set (see src/server/README.md).</summary>
internal sealed class RequiresMailpitFactAttribute : FactAttribute
{
    public const string SmtpVariable = "TEST_MAILPIT_SMTP";
    public const string UrlVariable = "TEST_MAILPIT_URL";

    public RequiresMailpitFactAttribute()
    {
        if (Smtp is null || Url is null)
        {
            Skip = $"Set {SmtpVariable} (host:port) and {UrlVariable} to a running Mailpit to run this test.";
        }
    }

    public static string? Smtp => Environment.GetEnvironmentVariable(SmtpVariable);

    public static string? Url => Environment.GetEnvironmentVariable(UrlVariable);
}