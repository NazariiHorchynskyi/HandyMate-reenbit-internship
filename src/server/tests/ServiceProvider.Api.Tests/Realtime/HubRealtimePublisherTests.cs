using System.Collections.Concurrent;
using System.Net;
using System.Net.Http.Json;

using Microsoft.AspNetCore.SignalR;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Logging.Abstractions;

using ServiceProvider.Api.Realtime;
using ServiceProvider.Api.Tests.TestSupport;
using ServiceProvider.Application.Realtime;
using ServiceProvider.Tests.Shared;

using static ServiceProvider.Api.Tests.TestSupport.RealtimeTestSupport;

namespace ServiceProvider.Api.Tests.Realtime;

/// <summary>
/// The publisher (Story 6.7, live updates T1 and T3): one <c>DocumentChanged</c> to the Provider's group for every change and a
/// <c>VersionChanged</c> to the document's group only for a change that raised the version, pinned change by change. A failing hub
/// never breaks a save (risk 3): the publisher catches each send's error, logs it once with ids only, and the answer is the same 200.
/// One host where both hubs throw: the Provider's edit, then the Customer's approval; and a send that never ends, which the 2-second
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

        // The setup's own hints (the Estimate's Created and LinkGenerated) failed too: only what comes after them is counted.
        var setUp = Errors(recorder).Count;
        using var edited = await SendAsync(client, estimate.AccessToken, HttpMethod.Put, $"/api/estimates/{estimate.DocumentId}", Items(version: 0));
        var afterEdit = Errors(recorder).Skip(setUp).ToList();
        using var approved = await client.PostAsJsonAsync($"/api/public/estimates/{estimate.Token}/approve", new { version = 1 });

        Assert.Equal((HttpStatusCode.OK, HttpStatusCode.OK), (edited.StatusCode, approved.StatusCode));

        // The edit: its DocumentChanged and its VersionChanged. The approval: the notification, the Estimate's DocumentChanged and
        // VersionChanged, and the DocumentChanged of the Invoice it made.
        Assert.Equal(2, afterEdit.Count);
        Assert.Single(afterEdit, error => error.Contains("DocumentChanged Edited", StringComparison.Ordinal));
        Assert.Single(afterEdit, error => error.Contains("VersionChanged", StringComparison.Ordinal));
        var errors = Errors(recorder).Skip(setUp).ToList();
        Assert.Equal(6, errors.Count);
        Assert.Single(errors, error => error.Contains("NotificationCreated", StringComparison.Ordinal));
        Assert.Single(errors, error => error.Contains("DocumentChanged Approved", StringComparison.Ordinal));
        Assert.Single(errors, error => error.Contains("DocumentChanged Created", StringComparison.Ordinal));
        Assert.Equal(2, errors.Count(error => error.Contains("VersionChanged", StringComparison.Ordinal)));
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

    // The one rule of RealtimeDocumentChange.RaisesVersion, change by change: the Customer hub hears exactly what T1 sends it, with
    // the same JSON, so the Customer's page (T4) sees no change.
    [Theory]
    [InlineData(DocumentChange.Created, false)]
    [InlineData(DocumentChange.LinkGenerated, false)]
    [InlineData(DocumentChange.Edited, true)]
    [InlineData(DocumentChange.Approved, true)]
    [InlineData(DocumentChange.Rejected, true)]
    [InlineData(DocumentChange.Paid, true)]
    [InlineData(DocumentChange.PaidInCash, true)]
    [InlineData(DocumentChange.Canceled, true)]
    [InlineData(DocumentChange.MovedToActive, true)]
    [InlineData(DocumentChange.Revised, true)]
    [InlineData(DocumentChange.Deleted, true)]
    public async Task DocumentChanged_goes_to_the_Providers_group_and_VersionChanged_to_the_documents_group_only_when_the_version_rose(
        DocumentChange change, bool versionChanged)
    {
        var providerHub = new RecordingHubContext<ProviderHub>();
        var customerHub = new RecordingHubContext<CustomerHub>();
        var publisher = new HubRealtimePublisher(providerHub, customerHub, NullLogger<HubRealtimePublisher>.Instance);
        var documentId = Guid.Parse("01938a3c-0000-7000-8000-000000000002");
        var providerId = Guid.Parse("01938a3c-0000-7000-8000-000000000004");
        int? version = change == DocumentChange.Deleted ? null : 4;
        var documentChange = new RealtimeDocumentChange(RealtimeDocumentKind.Invoice, documentId, Guid.NewGuid(), providerId, change, version);

        await publisher.DocumentChangedAsync(documentChange, CancellationToken.None);

        var toProvider = Assert.Single(providerHub.Sent);
        Assert.Equal(("provider:01938a3c-0000-7000-8000-000000000004", "DocumentChanged"), (toProvider.Group, toProvider.Method));
        Assert.Equal(DocumentChangedMessage.From(documentChange), Assert.Single(toProvider.Args));
        if (versionChanged)
        {
            var toPage = Assert.Single(customerHub.Sent);
            Assert.Equal(("doc:invoice:01938a3c-0000-7000-8000-000000000002", "VersionChanged"), (toPage.Group, toPage.Method));
            Assert.Equal(new VersionChangedMessage(version), Assert.Single(toPage.Args));
        }
        else
        {
            Assert.Empty(customerHub.Sent);
        }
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

    // A hub context that keeps every send: the group, the event and the arguments.
    private sealed class RecordingHubContext<THub> : IHubContext<THub>, IHubClients
        where THub : Hub
    {
        private readonly ConcurrentQueue<(string Group, string Method, object?[] Args)> _sent = new();

        public IReadOnlyList<(string Group, string Method, object?[] Args)> Sent => [.. _sent];

        public IHubClients Clients => this;

        public IGroupManager Groups => throw new InvalidOperationException("Not used by the publisher.");

        IClientProxy IHubClients<IClientProxy>.All => throw new InvalidOperationException("The publisher sends to groups only.");

        IClientProxy IHubClients<IClientProxy>.AllExcept(IReadOnlyList<string> excludedConnectionIds) => throw new InvalidOperationException("The publisher sends to groups only.");

        IClientProxy IHubClients<IClientProxy>.Client(string connectionId) => throw new InvalidOperationException("The publisher sends to groups only.");

        IClientProxy IHubClients<IClientProxy>.Clients(IReadOnlyList<string> connectionIds) => throw new InvalidOperationException("The publisher sends to groups only.");

        IClientProxy IHubClients<IClientProxy>.Group(string groupName) => new GroupProxy(groupName, _sent);

        IClientProxy IHubClients<IClientProxy>.GroupExcept(string groupName, IReadOnlyList<string> excludedConnectionIds) =>
            throw new InvalidOperationException("The publisher never leaves a connection out.");

        IClientProxy IHubClients<IClientProxy>.Groups(IReadOnlyList<string> groupNames) => throw new InvalidOperationException("The publisher sends to one group at a time.");

        IClientProxy IHubClients<IClientProxy>.User(string userId) => throw new InvalidOperationException("The publisher sends to groups only.");

        IClientProxy IHubClients<IClientProxy>.Users(IReadOnlyList<string> userIds) => throw new InvalidOperationException("The publisher sends to groups only.");

        private sealed class GroupProxy(string group, ConcurrentQueue<(string Group, string Method, object?[] Args)> sent) : IClientProxy
        {
            public Task SendCoreAsync(string method, object?[] args, CancellationToken cancellationToken = default)
            {
                sent.Enqueue((group, method, args));
                return Task.CompletedTask;
            }
        }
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