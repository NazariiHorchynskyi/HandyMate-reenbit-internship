using ServiceProvider.Application.Email;

namespace ServiceProvider.Application.Tests.Email;

public sealed class PasswordChangedEmailTests
{
    private static readonly Uri Link = new("https://app.example.com/reset-password");

    [Fact]
    public void Create_HasTheAgreedSubjectOnOneLine()
    {
        var message = PasswordChangedEmail.Create("provider@example.com", Link);

        Assert.Equal("Your password was changed", message.Subject);
        Assert.DoesNotContain('\n', message.Subject);
    }

    [Fact]
    public void Create_PlainText_HasTheAgreedTextAndTheLink()
    {
        var message = PasswordChangedEmail.Create("provider@example.com", Link);

        Assert.Equal("provider@example.com", message.To);
        Assert.Contains("The password for your account was just changed.", message.PlainTextBody, StringComparison.Ordinal);
        Assert.Contains("If you did this, there's nothing else to do.", message.PlainTextBody, StringComparison.Ordinal);
        Assert.Contains("If you didn't, reset your password now:", message.PlainTextBody, StringComparison.Ordinal);
        Assert.EndsWith(Link.AbsoluteUri, message.PlainTextBody, StringComparison.Ordinal);
    }

    [Fact]
    public void Create_Html_HasTheTextAndTheLinkEncoded()
    {
        // A link with characters that must be encoded in HTML, so the test shows that they are.
        var link = new Uri("https://app.example.com/client/reset-password?from=email&x=\"<b>\"");

        var message = PasswordChangedEmail.Create("provider@example.com", link);

        Assert.Contains("The password for your account was just changed.", message.HtmlBody, StringComparison.Ordinal);
        Assert.Contains("If you didn't, reset your password now:", message.HtmlBody, StringComparison.Ordinal);
        Assert.Contains("href=\"https://app.example.com/client/reset-password?from=email&amp;x=%22%3Cb%3E%22\"", message.HtmlBody, StringComparison.Ordinal);
        Assert.DoesNotContain("&x=", message.HtmlBody, StringComparison.Ordinal);
    }

    [Fact]
    public void Create_HasNoResetToken()
    {
        var message = PasswordChangedEmail.Create("provider@example.com", Link);

        Assert.DoesNotContain("token=", message.PlainTextBody, StringComparison.Ordinal);
        Assert.DoesNotContain("token=", message.HtmlBody, StringComparison.Ordinal);
    }

    [Fact]
    public void Create_InvalidRecipient_Throws()
    {
        Assert.Throws<ArgumentException>(() => PasswordChangedEmail.Create("not-an-email", Link));
    }
}