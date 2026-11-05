using ServiceProvider.Application.Email;

namespace ServiceProvider.Application.Tests.Email;

public sealed class ConfirmationEmailTests
{
    private static readonly Uri Link = new("https://app.example.com/verify-email?userId=0192f3a4&token=a%2Bb%2Fc%3D");

    [Fact]
    public void Create_PutsTheLinkInBothParts()
    {
        var message = ConfirmationEmail.Create("provider@example.com", Link);

        Assert.Equal("provider@example.com", message.To);
        Assert.Contains(Link.AbsoluteUri, message.PlainTextBody, StringComparison.Ordinal);
        // '&' is written as &amp; inside HTML attributes and text.
        Assert.Contains("href=\"https://app.example.com/verify-email?userId=0192f3a4&amp;token=a%2Bb%2Fc%3D\"", message.HtmlBody, StringComparison.Ordinal);
    }

    [Fact]
    public void Create_HasASingleLineSubject()
    {
        var message = ConfirmationEmail.Create("provider@example.com", Link);

        Assert.Equal(ConfirmationEmail.Subject, message.Subject);
        Assert.DoesNotContain('\n', message.Subject);
    }

    [Fact]
    public void Create_StatesTheSixtyMinuteLifespan()
    {
        var message = ConfirmationEmail.Create("provider@example.com", Link);

        Assert.Contains("60 minutes", message.PlainTextBody, StringComparison.Ordinal);
        Assert.Contains("60 minutes", message.HtmlBody, StringComparison.Ordinal);
    }

    [Fact]
    public void Create_InvalidRecipient_Throws()
    {
        Assert.Throws<ArgumentException>(() => ConfirmationEmail.Create("not-an-email", Link));
    }
}