using System.Net;

using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

using ServiceProvider.Api.Extensions;
using ServiceProvider.Api.Logging;
using ServiceProvider.Api.Realtime;
using ServiceProvider.Api.Tests.TestSupport;
using ServiceProvider.Tests.Shared;

using static ServiceProvider.Api.Tests.TestSupport.RealtimeTestSupport;

namespace ServiceProvider.Api.Tests.Logging;

/// <summary>
/// The tokens of live updates stay out of the logs (Story 6.7, live updates T1, decision 8): the value of <c>access_token=</c> in a
/// hub's query is hidden as the document-link token is, and a full connect, <c>Watch</c> and event write neither token.
/// </summary>
public sealed partial class DocumentLinkTokenRedactionTests
{
    private const string AccessToken = "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.c2lnbmF0dXJlLXBhcnQ_-x";

    [Theory]
    [InlineData("POST http://h/hubs/provider/negotiate?negotiateVersion=1&access_token={0}", "POST http://h/hubs/provider/negotiate?negotiateVersion=1&access_token={redacted}")]
    [InlineData("GET http://h/hubs/provider?access_token={0}&id=abc", "GET http://h/hubs/provider?access_token={redacted}&id=abc")]
    [InlineData("GET /hubs/provider?id=abc&access_token={0} - -", "GET /hubs/provider?id=abc&access_token={redacted} - -")]
    public void The_value_of_access_token_in_a_query_is_replaced_and_the_rest_is_kept(string format, string expected) =>
        Assert.Equal(expected, DocumentLinkTokenRedactor.Redact(string.Format(System.Globalization.CultureInfo.InvariantCulture, format, AccessToken)));

    [Theory]
    [InlineData("GET /hubs/provider?access%5Ftoken={0}&id=abc", "GET /hubs/provider?access%5Ftoken={redacted}&id=abc")]
    [InlineData("GET /hubs/provider?id=abc&access%5ftoken={0} - -", "GET /hubs/provider?id=abc&access%5ftoken={redacted} - -")]
    [InlineData("GET /hubs/provider?%61ccess%5Ftoken={0}", "GET /hubs/provider?%61ccess%5Ftoken={redacted}")]
    public void The_value_of_a_percent_encoded_access_token_key_is_replaced_and_the_rest_is_kept(string format, string expected) =>
        Assert.Equal(expected, DocumentLinkTokenRedactor.Redact(string.Format(System.Globalization.CultureInfo.InvariantCulture, format, AccessToken)));

    [Theory]
    [InlineData("GET /hubs/provider?id=a%20b&other=1")]
    [InlineData("GET /hubs/provider?my%5Ftoken=abc")]
    public void A_percent_encoded_key_that_is_not_access_token_is_not_changed(string text) => Assert.Equal(text, DocumentLinkTokenRedactor.Redact(text));

    [Theory]
    [InlineData("GET /hubs/provider?id=abc")]
    [InlineData("access_token")]
    [InlineData("The access_token query is read only under /hubs/")]
    public void Text_without_an_access_token_value_is_not_changed(string text) => Assert.Equal(text, DocumentLinkTokenRedactor.Redact(text));

    [Fact]
    public async Task A_full_connect_Watch_and_event_write_neither_token_to_a_log_of_the_real_host()
    {
        var recorder = new RecordingLoggerProvider();
        using var factory = new ApiFactory(
            connectionString: await SqlServerTestDatabase.GetConnectionStringAsync(),
            configureServices: services =>
            {
                services.AddSingleton<ILoggerProvider>(recorder);
                services.AddDocumentLinkTokenRedaction();
            });
        using var client = factory.CreateClient();
        var estimate = await MakeEstimateLinkAsync(client, (await SignUpAsync(client)).AccessToken);

        // The browser's WebSocket sends the access token in the query: its negotiate is logged with the query.
        using (var negotiate = await NegotiateAsync(client, RealtimeContract.ProviderHubPath, query: $"&access_token={estimate.AccessToken}"))
        {
            Assert.Equal(HttpStatusCode.OK, negotiate.StatusCode);
        }

        await using var provider = ProviderConnection(factory, estimate.AccessToken);
        await using var customer = CustomerConnection(factory);
        var notifications = new Inbox(provider, RealtimeContract.NotificationCreatedEvent);
        var versions = new Inbox(customer, RealtimeContract.VersionChangedEvent);
        await provider.StartAsync();
        await customer.StartAsync();
        Assert.True(await WatchAsync(customer, RealtimeContract.EstimateKind, estimate.Token));

        await CallAsync(client, null, HttpMethod.Post, $"/api/public/estimates/{estimate.Token}/approve", new { version = 0 });
        await notifications.NextAsync();
        await versions.NextAsync();

        Assert.Contains("access_token={redacted}", recorder.Text, StringComparison.Ordinal);
        Assert.DoesNotContain(estimate.AccessToken, recorder.Text, StringComparison.Ordinal);
        Assert.DoesNotContain(estimate.Token, recorder.Text, StringComparison.Ordinal);
    }
}