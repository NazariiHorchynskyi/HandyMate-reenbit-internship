using System.Globalization;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Threading.Channels;

using Microsoft.AspNetCore.Http.Connections;
using Microsoft.AspNetCore.SignalR;
using Microsoft.AspNetCore.SignalR.Client;

using ServiceProvider.Api.Realtime;

namespace ServiceProvider.Api.Tests.TestSupport;

/// <summary>
/// Connections to the two hubs of live updates (Story 6.7, live updates T1) through the in-memory test server, over Long Polling
/// (the transport that works through <c>TestServer</c>'s handler), and the Provider data the hub tests need: a signed-up Provider,
/// an Estimate's or an Invoice's link. Every wait has a short timeout, so a missing event fails the test instead of hanging it.
/// </summary>
internal static class RealtimeTestSupport
{
    public const string Password = "Password1";

    /// <summary>How long a test waits for an event or a close.</summary>
    public static readonly TimeSpan WaitTimeout = TimeSpan.FromSeconds(10);

    /// <summary>A connection to <c>/hubs/provider</c> with <paramref name="accessToken"/> in the Authorization header; not started.</summary>
    public static HubConnection ProviderConnection(ApiFactory factory, string? accessToken) =>
        Connection(factory, RealtimeContract.ProviderHubPath, accessToken);

    /// <summary>
    /// Starts a Provider hub connection and returns once it is in its Provider's group. The server answers the handshake before
    /// <c>OnConnectedAsync</c> adds the connection to the group, so an event sent right after <c>StartAsync</c> can reach nobody;
    /// the server dispatches a call only after <c>OnConnectedAsync</c>, so the answer to one (the hub has no methods: "does not
    /// exist") proves the join is done.
    /// </summary>
    public static async Task StartJoinedAsync(HubConnection connection)
    {
        await connection.StartAsync();
        await AdmittedAsync(connection);
    }

    /// <summary>
    /// Returns once the server has run <c>OnConnectedAsync</c> for <paramref name="connection"/> and kept it open: the answer to a
    /// call is sent only after <c>OnConnectedAsync</c>, and a method the hub does not have is answered "does not exist" without a close
    /// (unlike a refused <c>Watch</c>, whose close can overtake its answer over Long Polling).
    /// </summary>
    public static Task AdmittedAsync(HubConnection connection) =>
        Assert.ThrowsAsync<HubException>(() => connection.InvokeAsync(ProbeMethod).WaitAsync(WaitTimeout));

    // Not a method of either hub: only its "does not exist" answer is wanted.
    private const string ProbeMethod = "Probe";

    /// <summary>An anonymous connection to <c>/hubs/customer</c>; not started.</summary>
    public static HubConnection CustomerConnection(ApiFactory factory) => Connection(factory, RealtimeContract.CustomerHubPath, null);

    /// <summary>Completes when <paramref name="connection"/> is closed (by the server or by an error); register it before the action.</summary>
    public static Task ClosedAsync(HubConnection connection)
    {
        var closed = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        connection.Closed += _ =>
        {
            closed.TrySetResult();
            return Task.CompletedTask;
        };
        return closed.Task;
    }

    /// <summary>Starts <paramref name="connection"/> and waits until it is closed; a start the server refuses counts as closed.</summary>
    public static async Task StartAndExpectClosedAsync(HubConnection connection)
    {
        var closed = ClosedAsync(connection);
        try
        {
            await connection.StartAsync();
        }
        catch (Exception exception) when (exception is HttpRequestException or InvalidOperationException or IOException)
        {
            // Refused before or during the handshake: the connection never opened.
            return;
        }

        await closed.WaitAsync(WaitTimeout);
    }

    /// <summary>Calls <c>Watch(kind, token)</c> and returns <c>watching</c>.</summary>
    public static async Task<bool> WatchAsync(HubConnection connection, string kind, string token)
    {
        var answer = await connection.InvokeAsync<JsonElement>(RealtimeContract.WatchMethod, kind, token).WaitAsync(WaitTimeout);
        Assert.Equal(["watching"], answer.EnumerateObject().Select(property => property.Name));
        return answer.GetProperty("watching").GetBoolean();
    }

    /// <summary>Signs a new Provider up; returns its access and refresh tokens.</summary>
    public static async Task<(string AccessToken, string RefreshToken)> SignUpAsync(HttpClient client)
    {
        using var response = await client.PostAsJsonAsync(
            "/api/auth/sign-up",
            new { email = $"realtime.{Guid.NewGuid():N}@example.com", password = Password, timeZoneId = "America/Chicago" });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        using var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        return (json.RootElement.GetProperty("accessToken").GetString()!, json.RootElement.GetProperty("refreshToken").GetString()!);
    }

    /// <summary>Makes a Customer, a Job and its Estimate for the Provider of <paramref name="accessToken"/>, and generates the link.</summary>
    public static async Task<Linked> MakeEstimateLinkAsync(HttpClient client, string accessToken)
    {
        var jobId = await MakeJobAsync(client, accessToken);
        var estimate = await CallAsync(client, accessToken, HttpMethod.Post, $"/api/jobs/{jobId}/estimates", Items());
        var estimateId = estimate.GetProperty("id").GetGuid();
        var link = await CallAsync(client, accessToken, HttpMethod.Post, $"/api/estimates/{estimateId}/link");
        return new Linked(accessToken, link.GetProperty("link").GetString()!.Split("/e/")[1], estimateId, jobId);
    }

    /// <summary>The same for an Invoice made directly in its own Job.</summary>
    public static async Task<Linked> MakeInvoiceLinkAsync(HttpClient client, string accessToken)
    {
        var jobId = await MakeJobAsync(client, accessToken);
        var invoice = await CallAsync(client, accessToken, HttpMethod.Post, $"/api/jobs/{jobId}/invoices", Items());
        var invoiceId = invoice.GetProperty("id").GetGuid();
        var link = await CallAsync(client, accessToken, HttpMethod.Post, $"/api/invoices/{invoiceId}/link");
        return new Linked(accessToken, link.GetProperty("link").GetString()!.Split("/i/")[1], invoiceId, jobId);
    }

    /// <summary>The one Line item every document of these tests has.</summary>
    public static object Items(int? version = null) => version is null
        ? new { items = new[] { new { name = "Valve", unitPrice = 45m, type = "Material", taxable = false, quantity = 2 } } }
        : new { items = new[] { new { name = "Valve", unitPrice = 45m, type = "Material", taxable = false, quantity = 3 } }, version };

    public static async Task<HttpResponseMessage> SendAsync(HttpClient client, string? accessToken, HttpMethod method, string path, object? body = null)
    {
        using var request = new HttpRequestMessage(method, path) { Content = body is null ? null : JsonContent.Create(body) };
        if (accessToken is not null)
        {
            request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", accessToken);
        }

        return await client.SendAsync(request);
    }

    /// <summary>Sends a request that must succeed and returns its JSON body (an empty object for a body-less answer).</summary>
    public static async Task<JsonElement> CallAsync(HttpClient client, string? accessToken, HttpMethod method, string path, object? body = null)
    {
        using var response = await SendAsync(client, accessToken, method, path, body);
        Assert.True(response.IsSuccessStatusCode, $"{method} {path} gave {(int)response.StatusCode}.");
        var text = await response.Content.ReadAsStringAsync();
        using var json = JsonDocument.Parse(string.IsNullOrEmpty(text) ? "{}" : text);
        return json.RootElement.Clone();
    }

    /// <summary>The negotiate request of a hub, as the client sends it before it connects.</summary>
    public static Task<HttpResponseMessage> NegotiateAsync(HttpClient client, string hubPath, string? accessToken = null, string query = "") =>
        SendAsync(client, accessToken, HttpMethod.Post, $"{hubPath}/negotiate?negotiateVersion=1{query}");

    public static string[] PropertyNames(JsonElement element) =>
        [.. element.EnumerateObject().Select(property => property.Name).Order(StringComparer.Ordinal)];

    private static HubConnection Connection(ApiFactory factory, string path, string? accessToken)
    {
        var server = factory.Server;
        return new HubConnectionBuilder()
            .WithUrl(new Uri(server.BaseAddress, path), options =>
            {
                options.Transports = HttpTransportType.LongPolling;
                options.HttpMessageHandlerFactory = _ => server.CreateHandler();
                if (accessToken is not null)
                {
                    options.AccessTokenProvider = () => Task.FromResult<string?>(accessToken);
                }
            })
            .Build();
    }

    private static async Task<Guid> MakeJobAsync(HttpClient client, string accessToken)
    {
        var customer = await CallAsync(client, accessToken, HttpMethod.Post, "/api/customers", new { name = "Test Customer", email = "c@example.com" });
        var soon = DateTime.UtcNow.AddDays(2).ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
        var job = await CallAsync(client, accessToken, HttpMethod.Post, "/api/jobs", new
        {
            customerId = customer.GetProperty("id").GetGuid(),
            description = "Fix kitchen sink",
            visits = new[] { new { date = soon, startTime = "09:00:00", endTime = "10:00:00", purpose = "Inspect the leak" } },
        });
        return job.GetProperty("id").GetGuid();
    }

    /// <summary>A Provider's document with its link: the access token, the link token, the document's and the Job's ids.</summary>
    public sealed record Linked(string AccessToken, string Token, Guid DocumentId, Guid JobId);

    /// <summary>Every message of one event on one connection, in the order they came.</summary>
    public sealed class Inbox
    {
        private readonly Channel<JsonElement> _messages = Channel.CreateUnbounded<JsonElement>();

        public Inbox(HubConnection connection, string eventName) =>
            connection.On<JsonElement>(eventName, message => _messages.Writer.TryWrite(message));

        /// <summary>The next message; fails the test when none comes in time.</summary>
        public async Task<JsonElement> NextAsync() => await _messages.Reader.ReadAsync().AsTask().WaitAsync(WaitTimeout);
    }
}