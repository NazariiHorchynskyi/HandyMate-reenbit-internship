using ServiceProvider.Api.Tests.TestSupport;

namespace ServiceProvider.Api.Tests.Email;

public sealed class EmailStartupTests
{
    [Fact]
    public void Smtp_provider_in_production_stops_the_api_from_starting()
    {
        var settings = new Dictionary<string, string?>
        {
            ["Email:Provider"] = "Smtp",
            ["Email:SmtpHost"] = "127.0.0.1",
            ["Email:SmtpPort"] = "1025",
        };
        using var factory = new ApiFactory("Production", settings: settings);

        var exception = Record.Exception(() => factory.CreateClient());

        Assert.NotNull(exception);
        Assert.Contains("only in Development", exception.ToString(), StringComparison.Ordinal);
    }

    [Fact]
    public void Missing_client_base_url_stops_the_api_from_starting()
    {
        // Without it, every link in an email would be broken: better to fail on start than to send such emails.
        using var factory = new ApiFactory(settings: new Dictionary<string, string?> { ["Client:BaseUrl"] = string.Empty });

        var exception = Record.Exception(() => factory.CreateClient());

        Assert.NotNull(exception);
        Assert.Contains("Client__BaseUrl", exception.ToString(), StringComparison.Ordinal);
    }

    [Fact]
    public async Task The_dev_test_email_route_no_longer_exists()
    {
        using var factory = new ApiFactory("Development", emailSender: new RecordingEmailSender());
        using var client = factory.CreateClient();

        using var response = await client.PostAsync("/dev/test-email", content: null, CancellationToken.None);

        Assert.Equal(System.Net.HttpStatusCode.NotFound, response.StatusCode);
    }
}