using System.Net;

using Microsoft.AspNetCore.SignalR.Client;

using ServiceProvider.Api.Realtime;
using ServiceProvider.Api.Tests.TestSupport;
using ServiceProvider.Tests.Shared;

using static ServiceProvider.Api.Tests.TestSupport.RealtimeTestSupport;

namespace ServiceProvider.Api.Tests.Realtime;

/// <summary>
/// The limits of the anonymous hub (Story 6.7, live updates T1, decision 3), each on its own host with the limit lowered: the
/// connections per IP (the next one is closed, a closed one frees its place), a connection without <c>Watch</c> in time is closed, a
/// message over the size limit closes the connection, and negotiate falls under the public rate limit (429). Hitting a limit costs
/// only live updates: the page keeps polling.
/// </summary>
public sealed partial class CustomerHubTests
{
    [Fact]
    public async Task A_connection_over_the_limit_per_IP_is_closed_and_a_closed_one_frees_its_place()
    {
        using var factory = LimitedHost(new() { ["Realtime:Customer:MaxConnectionsPerIp"] = "2" });
        await using var first = CustomerConnection(factory);
        await using var second = CustomerConnection(factory);
        await first.StartAsync();
        await second.StartAsync();

        await using var third = CustomerConnection(factory);
        await StartAndExpectClosedAsync(third);

        // A refused connection takes no place, so its close frees none: the next one is refused too.
        await using var stillFull = CustomerConnection(factory);
        await StartAndExpectClosedAsync(stillFull);

        Assert.Equal((HubConnectionState.Connected, HubConnectionState.Connected), (first.State, second.State));

        await first.StopAsync();
        await using var fourth = CustomerConnection(factory);
        var closed = ClosedAsync(fourth);
        await fourth.StartAsync();

        // The fourth stays: a close within a short wait would be the limit; the Watch timeout of this host is a minute.
        Assert.NotSame(closed, await Task.WhenAny(closed, Task.Delay(TimeSpan.FromSeconds(1))));
        Assert.Equal(HubConnectionState.Connected, fourth.State);
    }

    [Fact]
    public async Task A_connection_that_does_not_call_Watch_in_time_is_closed_and_a_watching_one_stays()
    {
        using var factory = LimitedHost(
            new() { ["Realtime:Customer:WatchTimeout"] = "00:00:01" },
            await SqlServerTestDatabase.GetConnectionStringAsync());
        using var client = factory.CreateClient();
        var estimate = await MakeEstimateLinkAsync(client, (await SignUpAsync(client)).AccessToken);
        await using var watching = CustomerConnection(factory);
        var inbox = new Inbox(watching, RealtimeContract.VersionChangedEvent);
        await watching.StartAsync();
        Assert.True(await WatchAsync(watching, RealtimeContract.EstimateKind, estimate.Token));

        // Opened after the watching one, so its timer fires later: once it is closed, the watching one's timer has fired too.
        await using var idle = CustomerConnection(factory);
        var closed = ClosedAsync(idle);
        await idle.StartAsync();
        await closed.WaitAsync(WaitTimeout);

        await CallAsync(client, estimate.AccessToken, HttpMethod.Put, $"/api/estimates/{estimate.DocumentId}", Items(version: 0));

        Assert.Equal(1, (await inbox.NextAsync()).GetProperty("version").GetInt32());
        Assert.Equal(HubConnectionState.Connected, watching.State);
    }

    [Fact]
    public async Task A_message_over_the_size_limit_closes_the_connection_without_an_answer()
    {
        using var factory = LimitedHost(new() { ["Realtime:Customer:MaximumReceiveMessageSize"] = "1024" });
        await using var connection = CustomerConnection(factory);
        await connection.StartAsync();
        var closed = ClosedAsync(connection);

        // Just over 1 KB: under the global 32 KB the hub would read it and answer { watching: false }, so only the hub's own
        // limit makes the call fail instead of answering.
        var invoke = connection.InvokeAsync<object>(RealtimeContract.WatchMethod, RealtimeContract.EstimateKind, new string('A', 1100));
        var exception = await Record.ExceptionAsync(() => invoke.WaitAsync(WaitTimeout));

        Assert.NotNull(exception);
        Assert.IsNotType<TimeoutException>(exception);
        await closed.WaitAsync(WaitTimeout);
    }

    [Fact]
    public async Task Negotiate_falls_under_the_public_rate_limit_shared_with_the_document_routes()
    {
        using var factory = LimitedHost(new() { ["RateLimiting:PublicEstimate:PermitLimit"] = "2" });
        using var client = factory.CreateClient();

        // A badly shaped token is 404 before any lookup, so this host needs no database.
        using var document = await client.GetAsync(new Uri("/api/public/estimates/short/version", UriKind.Relative));
        using var allowed = await NegotiateAsync(client, RealtimeContract.CustomerHubPath);
        using var refused = await NegotiateAsync(client, RealtimeContract.CustomerHubPath);

        Assert.Equal(HttpStatusCode.NotFound, document.StatusCode);
        Assert.Equal(HttpStatusCode.OK, allowed.StatusCode);
        Assert.Equal(HttpStatusCode.TooManyRequests, refused.StatusCode);
    }

    // A host of its own with one limit lowered and the Watch timeout long enough not to close a connection under test; a database
    // only for a test that watches a real link.
    private static ApiFactory LimitedHost(Dictionary<string, string?> settings, string? connectionString = null)
    {
        settings.TryAdd("Realtime:Customer:WatchTimeout", "00:01:00");
        return new ApiFactory(connectionString: connectionString, settings: settings);
    }
}