using System.Net;
using System.Text.Json;

using ServiceProvider.Api.Errors;
using ServiceProvider.Api.Tests.TestSupport;
using ServiceProvider.Application.Email;

namespace ServiceProvider.Api.Tests.Controllers;

public sealed class DevEmailControllerTests
{
    private static readonly Dictionary<string, string?> Acs = new()
    {
        ["Email:Provider"] = "AzureCommunicationServices",
        ["Email:AcsConnectionString"] = ApiFactory.FakeAcsConnectionString,
    };

    [Fact]
    public async Task Post_in_development_with_smtp_sends_a_test_email_and_returns_202()
    {
        var sender = new RecordingSender();
        using var factory = new ApiFactory("Development", emailSender: sender);
        using var client = factory.CreateClient();

        using var response = await client.PostAsync("/dev/test-email", content: null, CancellationToken.None);

        Assert.Equal(HttpStatusCode.Accepted, response.StatusCode);
        var message = Assert.Single(sender.Sent);
        Assert.Equal("developer@example.com", message.To);
        Assert.False(string.IsNullOrWhiteSpace(message.HtmlBody));
        Assert.False(string.IsNullOrWhiteSpace(message.PlainTextBody));
    }

    [Fact]
    public async Task Provider_failure_returns_the_generic_problem_without_details()
    {
        var sender = new RecordingSender { Failure = new EmailSendException(EmailSendFailure.Unavailable, "smtp down at 10.0.0.5") };
        using var factory = new ApiFactory("Development", emailSender: sender);
        using var client = factory.CreateClient();

        using var response = await client.PostAsync("/dev/test-email", content: null, CancellationToken.None);
        var body = await response.Content.ReadAsStringAsync();

        Assert.Equal(HttpStatusCode.InternalServerError, response.StatusCode);
        using var json = JsonDocument.Parse(body);
        Assert.Equal(ErrorCodes.Unexpected, json.RootElement.GetProperty("code").GetString());
        Assert.DoesNotContain("10.0.0.5", body, StringComparison.Ordinal);
    }

    [Theory]
    [InlineData("Production")]
    [InlineData("Staging")]
    public async Task Route_does_not_exist_outside_development(string environment)
    {
        using var factory = new ApiFactory(environment, emailSender: new RecordingSender());
        using var client = factory.CreateClient();

        using var response = await client.PostAsync("/dev/test-email", content: null, CancellationToken.None);

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    [Fact]
    public async Task Route_does_not_exist_in_development_with_the_acs_provider()
    {
        using var factory = new ApiFactory("Development", emailSettings: Acs, emailSender: new RecordingSender());
        using var client = factory.CreateClient();

        using var response = await client.PostAsync("/dev/test-email", content: null, CancellationToken.None);

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    [Fact]
    public async Task Route_is_not_in_the_openapi_document()
    {
        using var factory = new ApiFactory("Development");
        using var client = factory.CreateClient();

        var document = await client.GetStringAsync(new Uri("/openapi/v1.json", UriKind.Relative), CancellationToken.None);

        Assert.DoesNotContain("test-email", document, StringComparison.Ordinal);
        Assert.Contains("/api/status", document, StringComparison.Ordinal);
    }

    [Fact]
    public void Smtp_provider_in_production_stops_the_api_from_starting()
    {
        var settings = new Dictionary<string, string?>
        {
            ["Email:Provider"] = "Smtp",
            ["Email:SmtpHost"] = "127.0.0.1",
            ["Email:SmtpPort"] = "1025",
        };
        using var factory = new ApiFactory("Production", emailSettings: settings);

        var exception = Record.Exception(() => factory.CreateClient());

        Assert.NotNull(exception);
        Assert.Contains("only in Development", exception.ToString(), StringComparison.Ordinal);
    }

    private sealed class RecordingSender : IEmailSender
    {
        public List<EmailMessage> Sent { get; } = [];

        public EmailSendException? Failure { get; init; }

        public Task SendAsync(EmailMessage message, CancellationToken cancellationToken)
        {
            if (Failure is not null)
            {
                throw Failure;
            }

            Sent.Add(message);
            return Task.CompletedTask;
        }
    }
}