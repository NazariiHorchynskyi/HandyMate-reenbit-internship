using ServiceProvider.Application.Email;

namespace ServiceProvider.Application.Tests.Email;

public sealed class EmailMessageTests
{
    [Fact]
    public void Valid_message_keeps_its_parts_and_exposes_only_the_recipient_domain()
    {
        var message = new EmailMessage("anna@example.com", "Verify your email", "<p>Hi</p>", "Hi");

        Assert.Equal("anna@example.com", message.To);
        Assert.Equal("Verify your email", message.Subject);
        Assert.Equal("<p>Hi</p>", message.HtmlBody);
        Assert.Equal("Hi", message.PlainTextBody);
        Assert.Equal("example.com", message.RecipientDomain);
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData("not-an-address")]
    [InlineData("Anna <anna@example.com>")]
    [InlineData("a@example.com, b@example.com")]
    public void Recipient_that_is_not_a_plain_address_is_rejected(string to)
    {
        Assert.ThrowsAny<ArgumentException>(() => new EmailMessage(to, "Subject", "<p>x</p>", "x"));
    }

    [Theory]
    [InlineData("")]
    [InlineData("Hello\r\nBcc: attacker@example.com")]
    [InlineData("Hello\nWorld")]
    public void Subject_must_be_a_single_non_empty_line(string subject)
    {
        Assert.ThrowsAny<ArgumentException>(() => new EmailMessage("anna@example.com", subject, "<p>x</p>", "x"));
    }

    [Theory]
    [InlineData("", "text")]
    [InlineData("<p>x</p>", "")]
    public void Both_bodies_are_required(string html, string text)
    {
        Assert.ThrowsAny<ArgumentException>(() => new EmailMessage("anna@example.com", "Subject", html, text));
    }
}