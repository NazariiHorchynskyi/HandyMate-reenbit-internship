using System.Globalization;
using System.Net;
using System.Text.Json;

using Microsoft.AspNetCore.SignalR.Client;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

using ServiceProvider.Api.Realtime;
using ServiceProvider.Api.Tests.TestSupport;
using ServiceProvider.Application.Auth;
using ServiceProvider.Application.Auth.Sessions;
using ServiceProvider.Infrastructure.Auth;
using ServiceProvider.Tests.Shared;

using static ServiceProvider.Api.Tests.TestSupport.RealtimeTestSupport;

namespace ServiceProvider.Api.Tests.Realtime;

/// <summary>
/// <c>/hubs/provider</c> (Story 6.7, live updates T1, section 2): the access token is checked as on every endpoint (none, invalid,
/// expired and revoked are 401), <c>access_token</c> in the query counts only under <c>/hubs/</c>, the hub has no rate limit, and a
/// Customer's answer reaches only the Provider of the document, as one <c>NotificationCreated</c> of ids. Live updates T3: every saved
/// change of an Estimate or an Invoice, by the Provider on any device or by the Customer, reaches only its Provider as one
/// <c>DocumentChanged</c> per changed document.
/// </summary>
public sealed class ProviderHubTests
{
    private static readonly string[] NotificationCreatedNames = ["documentId", "jobId", "notificationId", "occurredAt", "tab", "type"];
    private static readonly string[] DocumentChangedNames = ["change", "documentId", "jobId", "kind", "version"];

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

    // The check at connect time passes for an open connection; the periodic check closes it after the sign-out.
    [Fact]
    public async Task An_open_connection_is_closed_after_its_session_is_signed_out()
    {
        using var factory = new ApiFactory(
            connectionString: await SqlServerTestDatabase.GetConnectionStringAsync(),
            settings: new Dictionary<string, string?> { ["Realtime:Provider:SessionCheckInterval"] = "00:00:01" });
        using var client = factory.CreateClient();
        var (accessToken, refreshToken) = await SignUpAsync(client);
        await using var connection = ProviderConnection(factory, accessToken);
        await connection.StartAsync();
        var closed = ClosedAsync(connection);

        await CallAsync(client, null, HttpMethod.Post, "/api/auth/sign-out", new { refreshToken });

        await closed.WaitAsync(WaitTimeout);
        Assert.Equal(HubConnectionState.Disconnected, connection.State);
    }

    // Counted, not timed: the test goes on once the hub has asked about the session three times, each time answered "active".
    [Fact]
    public async Task An_open_connection_of_an_active_session_stays_open_over_several_checks()
    {
        var script = new SessionCheckScript();
        using var factory = ScriptedSessionHost(script, new RecordingLoggerProvider());
        await using var connection = ProviderConnection(factory, IssueToken(factory));
        await connection.StartAsync();

        await script.AnsweredAsync(3);

        Assert.Equal(HubConnectionState.Connected, connection.State);
    }

    [Fact]
    public async Task Session_checks_that_fail_fewer_times_in_a_row_than_the_limit_keep_the_connection_and_log_a_warning_each()
    {
        var script = new SessionCheckScript();
        var recorder = new RecordingLoggerProvider();
        using var factory = ScriptedSessionHost(script, recorder);
        await using var connection = ProviderConnection(factory, IssueToken(factory));
        await connection.StartAsync();

        // The first check that passes after the failures comes after both warnings were logged (the checks run one after another).
        script.FailNext(2);
        await script.RecoveredAsync();

        Assert.Equal(HubConnectionState.Connected, connection.State);
        Assert.Equal(2, HubLogLines(recorder, "Warning").Count);
        Assert.Empty(HubLogLines(recorder, "Error"));
    }

    [Fact]
    public async Task Session_checks_that_keep_failing_close_the_connection_and_log_an_error()
    {
        var script = new SessionCheckScript();
        var recorder = new RecordingLoggerProvider();
        using var factory = ScriptedSessionHost(script, recorder);
        await using var connection = ProviderConnection(factory, IssueToken(factory));
        await connection.StartAsync();
        var closed = ClosedAsync(connection);

        script.FailNext(int.MaxValue);

        await closed.WaitAsync(WaitTimeout);
        Assert.Equal(HubConnectionState.Disconnected, connection.State);
        Assert.Single(HubLogLines(recorder, "Error"));
    }

    // A database that never answers must not stop the checks: the check times out after the interval and counts as failed.
    [Fact]
    public async Task A_session_check_that_gets_no_answer_counts_as_failed()
    {
        var script = new SessionCheckScript();
        var recorder = new RecordingLoggerProvider();
        using var factory = ScriptedSessionHost(script, recorder, maxFailedChecks: 1);
        await using var connection = ProviderConnection(factory, IssueToken(factory));
        await connection.StartAsync();
        var closed = ClosedAsync(connection);

        script.Hang();

        await closed.WaitAsync(WaitTimeout);
        Assert.Single(HubLogLines(recorder, "Error"));
    }

    [Theory]
    [InlineData("SessionCheckInterval", "00:00:00")]
    [InlineData("SessionCheckInterval", "01:00:01")]
    [InlineData("MaxFailedSessionChecks", "0")]
    public void An_invalid_Provider_hub_setting_stops_the_start(string name, string value)
    {
        using var factory = new ApiFactory(settings: new Dictionary<string, string?> { [$"Realtime:Provider:{name}"] = value });

        var refused = Assert.Throws<OptionsValidationException>(() => factory.CreateClient());

        Assert.Contains(ProviderHubOptions.SectionName, refused.Message, StringComparison.Ordinal);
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
        var invoiceOfA = await MakeInvoiceLinkAsync(client, providerA.AccessToken);
        var providerB = await MakeEstimateLinkAsync(client, (await SignUpAsync(client)).AccessToken);
        await using var connectionA = ProviderConnection(factory, providerA.AccessToken);
        await using var connectionB = ProviderConnection(factory, providerB.AccessToken);
        var inboxA = new Inbox(connectionA, RealtimeContract.NotificationCreatedEvent);
        var inboxB = new Inbox(connectionB, RealtimeContract.NotificationCreatedEvent);
        await StartJoinedAsync(connectionA);
        await StartJoinedAsync(connectionB);

        await CallAsync(client, null, HttpMethod.Post, $"/api/public/estimates/{providerA.Token}/approve", new { version = 0 });
        var toA = await inboxA.NextAsync();

        // B's own answer after A's: the first message B gets must be its own, since a connection keeps the order of its messages.
        await CallAsync(client, null, HttpMethod.Post, $"/api/public/estimates/{providerB.Token}/reject", new { version = 0, comment = "Too high" });
        var toB = await inboxB.NextAsync();

        // Then A's next known answer: it is A's next message, so B's answer sent A nothing.
        await CallAsync(client, null, HttpMethod.Post, $"/api/public/invoices/{invoiceOfA.Token}/pay", new { version = 0 });
        var nextToA = await inboxA.NextAsync();

        Assert.Equal(NotificationCreatedNames, PropertyNames(toA));
        Assert.Equal(("EstimateApproved", "estimates"), (toA.GetProperty("type").GetString(), toA.GetProperty("tab").GetString()));
        Assert.Equal((providerA.DocumentId, providerA.JobId), (toA.GetProperty("documentId").GetGuid(), toA.GetProperty("jobId").GetGuid()));
        Assert.Equal(("EstimateRejected", providerB.DocumentId), (toB.GetProperty("type").GetString(), toB.GetProperty("documentId").GetGuid()));
        Assert.Equal(("InvoicePaid", invoiceOfA.DocumentId), (nextToA.GetProperty("type").GetString(), nextToA.GetProperty("documentId").GetGuid()));

        var card = (await CallAsync(client, providerA.AccessToken, HttpMethod.Post, "/api/notifications")).GetProperty("notifications")
            .EnumerateArray().Single(card => card.GetProperty("documentId").GetGuid() == providerA.DocumentId);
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
        await StartJoinedAsync(connection);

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
        await StartJoinedAsync(connection);

        await CallAsync(client, accessToken, HttpMethod.Post, $"/api/invoices/{invoice.DocumentId}/paid-in-cash", new { version = 0 });

        // A Customer's answer after the Provider's own change: it is the first message, so the change sent none.
        await CallAsync(client, null, HttpMethod.Post, $"/api/public/estimates/{estimate.Token}/approve", new { version = 0 });
        var first = await inbox.NextAsync();

        Assert.Equal(estimate.DocumentId, first.GetProperty("documentId").GetGuid());
    }

    [Fact]
    public async Task An_edit_on_another_device_reaches_the_Providers_connection_as_DocumentChanged_with_the_saved_version()
    {
        using var factory = await ApiFactory.SharedWithDatabaseAsync();
        using var client = factory.CreateClient();
        var estimate = await MakeEstimateLinkAsync(client, (await SignUpAsync(client)).AccessToken);
        await using var deviceA = ProviderConnection(factory, estimate.AccessToken);
        var inbox = new Inbox(deviceA, RealtimeContract.DocumentChangedEvent);
        await StartJoinedAsync(deviceA);

        var edited = await CallAsync(client, estimate.AccessToken, HttpMethod.Put, $"/api/estimates/{estimate.DocumentId}", Items(version: 0));
        var message = await inbox.NextAsync();

        Assert.Equal(DocumentChangedNames, PropertyNames(message));
        Assert.Equal(
            ("estimate", estimate.DocumentId, estimate.JobId, "Edited", edited.GetProperty("version").GetInt32()),
            (message.GetProperty("kind").GetString(), message.GetProperty("documentId").GetGuid(), message.GetProperty("jobId").GetGuid(),
                message.GetProperty("change").GetString(), message.GetProperty("version").GetInt32()));
    }

    [Fact]
    public async Task A_new_Estimate_is_Created_its_first_link_is_LinkGenerated_with_the_version_unchanged_and_a_link_that_works_sends_nothing()
    {
        using var factory = await ApiFactory.SharedWithDatabaseAsync();
        using var client = factory.CreateClient();
        var accessToken = (await SignUpAsync(client)).AccessToken;
        await using var connection = ProviderConnection(factory, accessToken);
        var inbox = new Inbox(connection, RealtimeContract.DocumentChangedEvent);
        await StartJoinedAsync(connection);

        var estimate = await MakeEstimateLinkAsync(client, accessToken);
        var created = await inbox.NextAsync();
        var linked = await inbox.NextAsync();

        // Generate again while the link works saves nothing; then a known change: it is the next message.
        await CallAsync(client, accessToken, HttpMethod.Post, $"/api/estimates/{estimate.DocumentId}/link");
        await CallAsync(client, accessToken, HttpMethod.Put, $"/api/estimates/{estimate.DocumentId}", Items(version: 0));
        var next = await inbox.NextAsync();

        Assert.Equal(("Created", 0), (created.GetProperty("change").GetString(), created.GetProperty("version").GetInt32()));
        Assert.Equal(("LinkGenerated", 0), (linked.GetProperty("change").GetString(), linked.GetProperty("version").GetInt32()));
        Assert.Equal(("Edited", 1), (next.GetProperty("change").GetString(), next.GetProperty("version").GetInt32()));
        Assert.All([created, linked, next], message => Assert.Equal(estimate.DocumentId, message.GetProperty("documentId").GetGuid()));
    }

    [Fact]
    public async Task A_Customers_approval_sends_Approved_for_the_Estimate_and_Created_for_the_Invoice_it_made()
    {
        using var factory = await ApiFactory.SharedWithDatabaseAsync();
        using var client = factory.CreateClient();
        var estimate = await MakeEstimateLinkAsync(client, (await SignUpAsync(client)).AccessToken);
        await using var connection = ProviderConnection(factory, estimate.AccessToken);
        var inbox = new Inbox(connection, RealtimeContract.DocumentChangedEvent);
        await StartJoinedAsync(connection);

        await CallAsync(client, null, HttpMethod.Post, $"/api/public/estimates/{estimate.Token}/approve", new { version = 0 });
        JsonElement[] messages = [await inbox.NextAsync(), await inbox.NextAsync()];
        var invoice = (await CallAsync(client, estimate.AccessToken, HttpMethod.Get, $"/api/jobs/{estimate.JobId}")).GetProperty("invoice");

        // Sent together, so in either order.
        var byKind = messages.ToDictionary(message => message.GetProperty("kind").GetString()!);
        Assert.Equal(
            (estimate.DocumentId, "Approved", 1),
            (byKind["estimate"].GetProperty("documentId").GetGuid(), byKind["estimate"].GetProperty("change").GetString(),
                byKind["estimate"].GetProperty("version").GetInt32()));
        Assert.Equal(
            (invoice.GetProperty("id").GetGuid(), "Created", 0),
            (byKind["invoice"].GetProperty("documentId").GetGuid(), byKind["invoice"].GetProperty("change").GetString(),
                byKind["invoice"].GetProperty("version").GetInt32()));
        Assert.All(messages, message => Assert.Equal(estimate.JobId, message.GetProperty("jobId").GetGuid()));
    }

    [Fact]
    public async Task A_document_change_reaches_only_the_Provider_of_the_document()
    {
        using var factory = await ApiFactory.SharedWithDatabaseAsync();
        using var client = factory.CreateClient();
        var ofA = await MakeInvoiceLinkAsync(client, (await SignUpAsync(client)).AccessToken);
        var ofB = await MakeInvoiceLinkAsync(client, (await SignUpAsync(client)).AccessToken);
        await using var connectionA = ProviderConnection(factory, ofA.AccessToken);
        var inboxA = new Inbox(connectionA, RealtimeContract.DocumentChangedEvent);
        await StartJoinedAsync(connectionA);

        // B's change first, then A's own: A's first message is its own, so B's change sent A nothing.
        await CallAsync(client, ofB.AccessToken, HttpMethod.Post, $"/api/invoices/{ofB.DocumentId}/paid-in-cash", new { version = 0 });
        await CallAsync(client, ofA.AccessToken, HttpMethod.Post, $"/api/invoices/{ofA.DocumentId}/paid-in-cash", new { version = 0 });
        var first = await inboxA.NextAsync();

        Assert.Equal(
            ("invoice", ofA.DocumentId, "PaidInCash", 1),
            (first.GetProperty("kind").GetString(), first.GetProperty("documentId").GetGuid(), first.GetProperty("change").GetString(),
                first.GetProperty("version").GetInt32()));
    }

    private const string HubCategory = "ServiceProvider.Api.Realtime.ProviderHub";

    // A host without a database whose session store follows the script; the session is checked every second.
    private static ApiFactory ScriptedSessionHost(SessionCheckScript script, RecordingLoggerProvider recorder, int maxFailedChecks = 3) => new(
        settings: new Dictionary<string, string?>
        {
            ["Realtime:Provider:SessionCheckInterval"] = "00:00:01",
            ["Realtime:Provider:MaxFailedSessionChecks"] = maxFailedChecks.ToString(CultureInfo.InvariantCulture),
        },
        configureServices: services =>
        {
            services.AddSingleton<ILoggerProvider>(recorder);
            services.AddScoped<IRefreshTokenStore>(_ => new ScriptedSessionStore(script));
        });

    private static string IssueToken(ApiFactory factory) =>
        factory.Services.GetRequiredService<ITokenService>().IssueAccessToken(Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid()).Token;

    private static List<string> HubLogLines(RecordingLoggerProvider recorder, string level) =>
        [.. recorder.Text.Split('\n').Where(line => line.StartsWith($"{level} {HubCategory}:", StringComparison.Ordinal))];

    /// <summary>
    /// What the hub's next session checks answer: active, an error for the next few, or no answer at all. It counts the answered
    /// checks, so a test waits for a number of checks instead of a time.
    /// </summary>
    private sealed class SessionCheckScript
    {
        private readonly Lock _gate = new();
        private readonly List<(int Count, TaskCompletionSource Done)> _waiters = [];
        private readonly TaskCompletionSource _recovered = new(TaskCreationOptions.RunContinuationsAsynchronously);
        private int _failuresLeft;
        private int _answered;
        private bool _failed;
        private volatile bool _hangs;

        public void FailNext(int times)
        {
            lock (_gate)
            {
                _failuresLeft = times;
            }
        }

        public void Hang() => _hangs = true;

        /// <summary>Completes once <paramref name="count"/> checks in all have been answered; fails the test when they do not come in time.</summary>
        public Task AnsweredAsync(int count)
        {
            var done = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
            lock (_gate)
            {
                if (_answered >= count)
                {
                    done.SetResult();
                }
                else
                {
                    _waiters.Add((count, done));
                }
            }

            return done.Task.WaitAsync(WaitTimeout);
        }

        /// <summary>Completes at the first check that passes after a failed one.</summary>
        public Task RecoveredAsync() => _recovered.Task.WaitAsync(WaitTimeout);

        public async Task<bool> NextAsync(CancellationToken cancellationToken)
        {
            if (_hangs)
            {
                await Task.Delay(Timeout.Infinite, cancellationToken);
            }

            bool fails;
            lock (_gate)
            {
                fails = _failuresLeft > 0;
                if (fails)
                {
                    _failuresLeft--;
                    _failed = true;
                }
                else if (_failed)
                {
                    _recovered.TrySetResult();
                }

                _answered++;
                foreach (var waiter in _waiters.Where(waiter => waiter.Count <= _answered))
                {
                    waiter.Done.TrySetResult();
                }
            }

            return fails ? throw new InvalidOperationException("The database is down.") : true;
        }
    }

    // The token check of each request passes CancellationToken.None and always passes here, so only the hub's periodic check (a
    // token with a timeout) follows the script, and a failing check never turns a long poll into a 401.
    private sealed class ScriptedSessionStore(SessionCheckScript script) : ActiveSessionStore
    {
        public override Task<bool> IsSessionActiveAsync(Guid userId, Guid familyId, CancellationToken cancellationToken) =>
            cancellationToken.CanBeCanceled ? script.NextAsync(cancellationToken) : Task.FromResult(true);
    }
}