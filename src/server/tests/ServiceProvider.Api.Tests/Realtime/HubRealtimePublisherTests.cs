using System.Net;
using System.Net.Http.Json;

using Microsoft.AspNetCore.SignalR;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

using ServiceProvider.Api.Realtime;
using ServiceProvider.Api.Tests.TestSupport;
using ServiceProvider.Tests.Shared;

using static ServiceProvider.Api.Tests.TestSupport.RealtimeTestSupport;

namespace ServiceProvider.Api.Tests.Realtime;

/// <summary>
/// A failing hub never breaks a save (Story 6.7, live updates T1, risk 3): the publisher catches the send's error, logs it once with
/// ids only, and the answer is the same 200. One host where both hubs throw: the Provider's edit (a <c>VersionChanged</c> only), then
/// the Customer's approval (a <c>NotificationCreated</c> and a <c>VersionChanged</c>); and a send that never ends, which the 2-second
/// wait cuts short.
/// </summary>
public sealed class HubRealtimePublisherTests
{
    private const string PublisherCategory = "ServiceProvider.Api.Realtime.HubRealtimePublisher";

    [Fact]
    public async Task Hubs_that_throw_on_send_keep_the_edit_and_the_approval_200_and_log_one_error_per_hint()
    {
        var recorder = new RecordingLoggerProvider();
        using var factory = new ApiFactory(
            connectionString: await SqlServerTestDatabase.GetConnectionStringAsync(),
            configureServices: services =>
            {
                services.AddSingleton<ILoggerProvider>(recorder);
                services.AddSingleton<IHubContext<ProviderHub>>(new ThrowingHubContext<ProviderHub>());
                services.AddSingleton<IHubContext<CustomerHub>>(new ThrowingHubContext<CustomerHub>());
            });
        using var client = factory.CreateClient();
        var estimate = await MakeEstimateLinkAsync(client, (await SignUpAsync(client)).AccessToken);

        using var edited = await SendAsync(client, estimate.AccessToken, HttpMethod.Put, $"/api/estimates/{estimate.DocumentId}", Items(version: 0));
        var afterEdit = Errors(recorder);
        using var approved = await client.PostAsJsonAsync($"/api/public/estimates/{estimate.Token}/approve", new { version = 1 });

        Assert.Equal((HttpStatusCode.OK, HttpStatusCode.OK), (edited.StatusCode, approved.StatusCode));
        Assert.Contains("VersionChanged", Assert.Single(afterEdit), StringComparison.Ordinal);
        var errors = Errors(recorder);
        Assert.Equal(3, errors.Count);
        Assert.Single(errors, error => error.Contains("NotificationCreated", StringComparison.Ordinal));
        Assert.All(errors, error =>
        {
            Assert.DoesNotContain(estimate.Token, error, StringComparison.Ordinal);
            Assert.DoesNotContain("Test Customer", error, StringComparison.Ordinal);
        });
    }

    // A client that stopped reading holds a send while its buffer is full: the action still answers after the 2-second wait, and
    // the send that never ends is logged once.
    [Fact]
    public async Task A_send_that_never_completes_keeps_the_edit_200_within_the_wait_and_logs_one_error()
    {
        var recorder = new RecordingLoggerProvider();
        using var factory = new ApiFactory(
            connectionString: await SqlServerTestDatabase.GetConnectionStringAsync(),
            configureServices: services =>
            {
                services.AddSingleton<ILoggerProvider>(recorder);
                services.AddSingleton<IHubContext<CustomerHub>>(new HangingHubContext<CustomerHub>());
            });
        using var client = factory.CreateClient();
        var estimate = await MakeEstimateLinkAsync(client, (await SignUpAsync(client)).AccessToken);

        using var edited = await SendAsync(client, estimate.AccessToken, HttpMethod.Put, $"/api/estimates/{estimate.DocumentId}", Items(version: 0))
            .WaitAsync(WaitTimeout);

        Assert.Equal(HttpStatusCode.OK, edited.StatusCode);
        var error = Assert.Single(Errors(recorder));
        Assert.Contains("VersionChanged", error, StringComparison.Ordinal);
        Assert.Contains(estimate.DocumentId.ToString(), error, StringComparison.Ordinal);
    }

    private static List<string> Errors(RecordingLoggerProvider recorder) =>
        [.. recorder.Text.Split('\n').Where(line => line.StartsWith($"Error {PublisherCategory}:", StringComparison.Ordinal))];

    // A hub context whose every send throws, as a broken transport would.
    private sealed class ThrowingHubContext<THub> : IHubContext<THub>
        where THub : Hub
    {
        public IHubClients Clients => throw new InvalidOperationException("The hub is down.");

        public IGroupManager Groups => throw new InvalidOperationException("The hub is down.");
    }

    // A hub context whose every send waits for ever, as a client whose buffer is full would hold it.
    private sealed class HangingHubContext<THub> : IHubContext<THub>, IHubClients, IClientProxy
        where THub : Hub
    {
        public IHubClients Clients => this;

        public IGroupManager Groups => throw new InvalidOperationException("Not used by the publisher.");

        IClientProxy IHubClients<IClientProxy>.All => this;

        IClientProxy IHubClients<IClientProxy>.AllExcept(IReadOnlyList<string> excludedConnectionIds) => this;

        IClientProxy IHubClients<IClientProxy>.Client(string connectionId) => this;

        IClientProxy IHubClients<IClientProxy>.Clients(IReadOnlyList<string> connectionIds) => this;

        IClientProxy IHubClients<IClientProxy>.Group(string groupName) => this;

        IClientProxy IHubClients<IClientProxy>.GroupExcept(string groupName, IReadOnlyList<string> excludedConnectionIds) => this;

        IClientProxy IHubClients<IClientProxy>.Groups(IReadOnlyList<string> groupNames) => this;

        IClientProxy IHubClients<IClientProxy>.User(string userId) => this;

        IClientProxy IHubClients<IClientProxy>.Users(IReadOnlyList<string> userIds) => this;

        public Task SendCoreAsync(string method, object?[] args, CancellationToken cancellationToken = default) =>
            new TaskCompletionSource().Task;
    }
}