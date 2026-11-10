using Azure;
using Azure.Communication.Email;

using Microsoft.Extensions.Options;

using ServiceProvider.Application.Email;
using ServiceProvider.Infrastructure.Email;

using AcsMessage = Azure.Communication.Email.EmailMessage;
using AppMessage = ServiceProvider.Application.Email.EmailMessage;

namespace ServiceProvider.Infrastructure.Tests.Email;

public sealed class AcsEmailSenderTests
{
    private static readonly AppMessage Message = new("anna.smith@example.com", "Verify your email", "<p>secret-link</p>", "secret-link");

    private static readonly IOptions<EmailOptions> Options = Microsoft.Extensions.Options.Options.Create(new EmailOptions
    {
        Provider = EmailProvider.AzureCommunicationServices,
        FromAddress = "noreply@example.com",
        SenderName = "Service Provider",
    });

    [Fact]
    public async Task Send_submits_the_message_and_waits_only_until_started()
    {
        var client = new FakeClient();
        var sender = new AcsEmailSender(client, Options, new ListLogger<AcsEmailSender>());

        await sender.SendAsync(Message, CancellationToken.None);

        Assert.Equal(WaitUntil.Started, client.WaitUntil);
        Assert.Equal("noreply@example.com", client.Sent?.SenderAddress);
        Assert.Equal("Verify your email", client.Sent?.Content.Subject);
        Assert.Equal("anna.smith@example.com", Assert.Single(client.Sent!.Recipients.To).Address);
        Assert.Equal("<p>secret-link</p>", client.Sent.Content.Html);
        Assert.Equal("secret-link", client.Sent.Content.PlainText);
    }

    [Fact]
    public async Task Send_logs_provider_operation_id_and_recipient_domain_only()
    {
        var logger = new ListLogger<AcsEmailSender>();
        var sender = new AcsEmailSender(new FakeClient(), Options, logger);

        await sender.SendAsync(Message, CancellationToken.None);

        var text = logger.Text;
        Assert.Contains("AzureCommunicationServices", text, StringComparison.Ordinal);
        Assert.Contains("operation-1", text, StringComparison.Ordinal);
        Assert.Contains("example.com", text, StringComparison.Ordinal);
        Assert.DoesNotContain("anna", text, StringComparison.Ordinal);
        Assert.DoesNotContain("secret-link", text, StringComparison.Ordinal);
    }

    [Theory]
    [InlineData(400, EmailSendFailure.Rejected)]
    [InlineData(403, EmailSendFailure.Rejected)]
    [InlineData(408, EmailSendFailure.Unavailable)]
    [InlineData(429, EmailSendFailure.Unavailable)]
    [InlineData(500, EmailSendFailure.Unavailable)]
    [InlineData(503, EmailSendFailure.Unavailable)]
    public async Task Send_maps_a_provider_error_to_EmailSendException(int status, EmailSendFailure expected)
    {
        var logger = new ListLogger<AcsEmailSender>();
        var providerFailure = new RequestFailedException(status, "provider detail anna.smith@example.com", "InvalidRecipientAddress", innerException: null);
        var client = new FakeClient { Failure = providerFailure };
        var sender = new AcsEmailSender(client, Options, logger);

        var exception = await Assert.ThrowsAsync<EmailSendException>(() => sender.SendAsync(Message, CancellationToken.None));

        Assert.Equal(expected, exception.Failure);

        // The provider's text can repeat the address, so only its status and code may reach the exception and the log.
        Assert.Null(exception.InnerException);
        var text = exception + "\n" + logger.Text;
        Assert.DoesNotContain("anna.smith", text, StringComparison.Ordinal);
        Assert.DoesNotContain("provider detail", text, StringComparison.Ordinal);
        Assert.Contains($"HTTP {status}", text, StringComparison.Ordinal);
        Assert.Contains("InvalidRecipientAddress", text, StringComparison.Ordinal);
    }

    private sealed class FakeClient : EmailClient
    {
        public WaitUntil? WaitUntil { get; private set; }

        public AcsMessage? Sent { get; private set; }

        public RequestFailedException? Failure { get; init; }

        public override Task<EmailSendOperation> SendAsync(WaitUntil wait, AcsMessage message, CancellationToken cancellationToken = default)
        {
            WaitUntil = wait;
            Sent = message;
            return Failure is null
                ? Task.FromResult<EmailSendOperation>(new FakeOperation())
                : Task.FromException<EmailSendOperation>(Failure);
        }
    }

    private sealed class FakeOperation : EmailSendOperation
    {
        public override string Id => "operation-1";
    }
}