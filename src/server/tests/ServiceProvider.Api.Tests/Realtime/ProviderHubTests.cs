using System.Net;
using System.Text.Json;

using Microsoft.AspNetCore.SignalR.Client;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;

using ServiceProvider.Api.Realtime;
using ServiceProvider.Api.Tests.TestSupport;
using ServiceProvider.Application.Auth;
using ServiceProvider.Infrastructure.Auth;

using static ServiceProvider.Api.Tests.TestSupport.RealtimeTestSupport;

namespace ServiceProvider.Api.Tests.Realtime;

/// <summary>
/// <c>/hubs/provider</c> (Story 6.7, live updates T1, section 2): the access token is checked as on every endpoint (none, invalid,
/// expired and revoked are 401), <c>access_token</c> in the query counts only under <c>/hubs/</c>, the hub has no rate limit, and a
/// Customer's answer reaches only the Provider of the document, as one <c>NotificationCreated</c> of ids.
/// </summary>
public sealed class ProviderHubTests
{
    private static readonly string[] NotificationCreatedNames = ["documentId", "jobId", "notificationId", "occurredAt", "tab", "type"];

    [Fact]
    public async Task Negotiate_without_a_token_or_with_an_invalid_or_expired_one_is_401()
    {
        using var factory = ApiFactory.Shared();
        using var client = factory.CreateClient();
        var expired = new JwtTokenService(Options.Create(new JwtSettings { SigningKey = ApiFactory.TestSigningKey }), new FixedTimeProvider(DateTimeOffset.UtcNow.AddHours(-2)))
            .IssueAccessToken(Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid()).Token;

        using var none = await NegotiateAsync(client, RealtimeContract.ProviderHubPath);
        using var invalid = await NegotiateAsync(client, RealtimeContract.ProviderHubPath, "not-a-token");
        using var old = await NegotiateAsync(client, RealtimeContract.ProviderHubPath, expired);

        Assert.Equal(
            (HttpStatusCode.Unauthorized, HttpStatusCode.Unauthorized, HttpStatusCode.Unauthorized),
            (none.StatusCode, invalid.StatusCode, old.StatusCode));
    }

    [Fact]
    public async Task A_connection_without_a_token_is_refused()
    {
        using var factory = ApiFactory.Shared();
        await using var connection = ProviderConnection(factory, accessToken: null);

        var refused = await Assert.ThrowsAsync<HttpRequestException>(() => connection.StartAsync());

        Assert.Equal(HttpStatusCode.Unauthorized, refused.StatusCode);
    }

    [Fact]
    public async Task The_token_of_a_signed_out_session_is_401()
    {
        using var factory = await ApiFactory.SharedWithDatabaseAsync();
        using var client = factory.CreateClient();
        var (accessToken, refreshToken) = await SignUpAsync(client);
        await CallAsync(client, null, HttpMethod.Post, "/api/auth/sign-out", new { refreshToken });

        using var negotiate = await NegotiateAsync(client, RealtimeContract.ProviderHubPath, accessToken);

        Assert.Equal(HttpStatusCode.Unauthorized, negotiate.StatusCode);
    }

    // WebSockets cannot send a header from a browser, so the token comes in the query, but only for the hubs (decision 2 of section 2).
    [Fact]
    public async Task An_access_token_in_the_query_is_read_for_a_hub_and_ignored_elsewhere()
    {
        using var factory = ApiFactory.Shared();
        using var client = factory.CreateClient();
        var token = factory.Services.GetRequiredService<ITokenService>().IssueAccessToken(Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid()).Token;

        using var hub = await NegotiateAsync(client, RealtimeContract.ProviderHubPath, query: $"&access_token={token}");
        using var api = await client.GetAsync(new Uri($"/api/notifications/has-new?access_token={token}", UriKind.Relative));

        Assert.Equal(HttpStatusCode.OK, hub.StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, api.StatusCode);
    }

    // The limiter is attached per endpoint and there is no global one, so the Provider's hub is never caught by the public limit.
    [Fact]
    public async Task The_Provider_hub_has_no_rate_limit()
    {
        using var factory = new ApiFactory(settings: new Dictionary<string, string?> { ["RateLimiting:PublicEstimate:PermitLimit"] = "1" });
        using var client = factory.CreateClient();
        var token = factory.Services.GetRequiredService<ITokenService>().IssueAccessToken(Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid()).Token;

        for (var attempt = 0; attempt < 5; attempt++)
        {
            using var negotiate = await NegotiateAsync(client, RealtimeContract.ProviderHubPath, token);
            Assert.Equal(HttpStatusCode.OK, negotiate.StatusCode);
        }
    }

    [Fact]
    public async Task A_Customers_answer_reaches_only_the_Provider_of_the_document_with_the_ids_of_the_notification()
    {
        using var factory = await ApiFactory.SharedWithDatabaseAsync();
        using var client = factory.CreateClient();
        var providerA = await MakeEstimateLinkAsync(client, (await SignUpAsync(client)).AccessToken);
        var providerB = await MakeEstimateLinkAsync(client, (await SignUpAsync(client)).AccessToken);
        await using var connectionA = ProviderConnection(factory, providerA.AccessToken);
        await using var connectionB = ProviderConnection(factory, providerB.AccessToken);
        var inboxA = new Inbox(connectionA, RealtimeContract.NotificationCreatedEvent);
        var inboxB = new Inbox(connectionB, RealtimeContract.NotificationCreatedEvent);
        await connectionA.StartAsync();
        await connectionB.StartAsync();

        await CallAsync(client, null, HttpMethod.Post, $"/api/public/estimates/{providerA.Token}/approve", new { version = 0 });
        var toA = await inboxA.NextAsync();

        // B's own answer after A's: the first message B gets must be its own, since a connection keeps the order of its messages.
        await CallAsync(client, null, HttpMethod.Post, $"/api/public/estimates/{providerB.Token}/reject", new { version = 0, comment = "Too high" });
        var toB = await inboxB.NextAsync();

        Assert.Equal(NotificationCreatedNames, PropertyNames(toA));
        Assert.Equal(("EstimateApproved", "estimates"), (toA.GetProperty("type").GetString(), toA.GetProperty("tab").GetString()));
        Assert.Equal((providerA.DocumentId, providerA.JobId), (toA.GetProperty("documentId").GetGuid(), toA.GetProperty("jobId").GetGuid()));
        Assert.Equal(("EstimateRejected", providerB.DocumentId), (toB.GetProperty("type").GetString(), toB.GetProperty("documentId").GetGuid()));
        Assert.False(inboxA.HasMessage);

        var card = (await CallAsync(client, providerA.AccessToken, HttpMethod.Post, "/api/notifications")).GetProperty("notifications")[0];
        Assert.Equal(card.GetProperty("id").GetGuid(), toA.GetProperty("notificationId").GetGuid());
        Assert.Equal(card.GetProperty("occurredAt").GetDateTimeOffset(), toA.GetProperty("occurredAt").GetDateTimeOffset());
    }

    [Fact]
    public async Task An_Invoice_payment_reaches_the_Provider_on_the_invoices_tab()
    {
        using var factory = await ApiFactory.SharedWithDatabaseAsync();
        using var client = factory.CreateClient();
        var invoice = await MakeInvoiceLinkAsync(client, (await SignUpAsync(client)).AccessToken);
        await using var connection = ProviderConnection(factory, invoice.AccessToken);
        var inbox = new Inbox(connection, RealtimeContract.NotificationCreatedEvent);
        await connection.StartAsync();

        await CallAsync(client, null, HttpMethod.Post, $"/api/public/invoices/{invoice.Token}/pay", new { version = 0 });
        var message = await inbox.NextAsync();

        Assert.Equal(
            ("InvoicePaid", "invoices", invoice.DocumentId, invoice.JobId),
            (message.GetProperty("type").GetString(), message.GetProperty("tab").GetString(), message.GetProperty("documentId").GetGuid(),
                message.GetProperty("jobId").GetGuid()));
    }

    [Fact]
    public async Task The_Providers_own_change_sends_no_notification()
    {
        using var factory = await ApiFactory.SharedWithDatabaseAsync();
        using var client = factory.CreateClient();
        var accessToken = (await SignUpAsync(client)).AccessToken;
        var invoice = await MakeInvoiceLinkAsync(client, accessToken);
        var estimate = await MakeEstimateLinkAsync(client, accessToken);
        await using var connection = ProviderConnection(factory, accessToken);
        var inbox = new Inbox(connection, RealtimeContract.NotificationCreatedEvent);
        await connection.StartAsync();

        await CallAsync(client, accessToken, HttpMethod.Post, $"/api/invoices/{invoice.DocumentId}/paid-in-cash", new { version = 0 });

        // A Customer's answer after the Provider's own change: it is the first message, so the change sent none.
        await CallAsync(client, null, HttpMethod.Post, $"/api/public/estimates/{estimate.Token}/approve", new { version = 0 });
        var first = await inbox.NextAsync();

        Assert.Equal(estimate.DocumentId, first.GetProperty("documentId").GetGuid());
    }
}