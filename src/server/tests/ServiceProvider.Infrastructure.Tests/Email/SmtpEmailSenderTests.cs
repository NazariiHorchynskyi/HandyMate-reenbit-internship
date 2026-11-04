using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;

using ServiceProvider.Application.Email;
using ServiceProvider.Infrastructure.Email;

namespace ServiceProvider.Infrastructure.Tests.Email;

public sealed class SmtpEmailSenderTests
{
    [Fact]
    public async Task Send_to_an_unreachable_server_throws_EmailSendException_as_unavailable()
    {
        // Nothing listens on port 1, so the connection is refused at once.
        var sender = new SmtpEmailSender(OptionsFor(port: 1), NullLogger<SmtpEmailSender>.Instance);
        var message = new EmailMessage("anna@example.com", "Subject", "<p>x</p>", "x");

        var exception = await Assert.ThrowsAsync<EmailSendException>(() => sender.SendAsync(message, CancellationToken.None));

        Assert.Equal(EmailSendFailure.Unavailable, exception.Failure);
        Assert.Null(exception.InnerException);
    }

    [Fact]
    public async Task Send_refused_by_the_server_keeps_the_server_text_and_the_address_out_of_the_exception_and_the_log()
    {
        // Servers often repeat the address in their error text; neither the exception nor the log may carry it.
        using var server = new FakeSmtpServer("550 5.1.1 <anna.smith@example.com>: Recipient address rejected: mailbox not found");
        var logger = new ListLogger<SmtpEmailSender>();
        var sender = new SmtpEmailSender(OptionsFor(server.Port), logger);
        var message = new EmailMessage("anna.smith@example.com", "Subject", "<p>x</p>", "x");

        var exception = await Assert.ThrowsAsync<EmailSendException>(() => sender.SendAsync(message, CancellationToken.None));

        Assert.Equal(EmailSendFailure.Rejected, exception.Failure);
        Assert.Null(exception.InnerException);
        var text = exception + "\n" + logger.Text;
        Assert.DoesNotContain("anna.smith", text, StringComparison.Ordinal);
        Assert.DoesNotContain("mailbox not found", text, StringComparison.Ordinal);
        Assert.Contains("550", text, StringComparison.Ordinal);
        Assert.Contains("RecipientNotAccepted", text, StringComparison.Ordinal);
        Assert.Contains("example.com", logger.Text, StringComparison.Ordinal);
    }

    private static IOptions<EmailOptions> OptionsFor(int port) => Microsoft.Extensions.Options.Options.Create(new EmailOptions
    {
        Provider = EmailProvider.Smtp,
        FromAddress = "noreply@serviceprovider.local",
        SenderName = "Service Provider",
        SmtpHost = "127.0.0.1",
        SmtpPort = port,
    });
}