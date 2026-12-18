using Microsoft.AspNetCore.SignalR;
using Microsoft.Extensions.Options;

using ServiceProvider.Application.Estimates.PublicEstimates;
using ServiceProvider.Application.Invoices.PublicInvoices;
using ServiceProvider.Application.Realtime;

namespace ServiceProvider.Api.Realtime;

/// <summary>
/// The Customer's anonymous hub (Story 6.7, live updates T1, section 2): the page calls <c>Watch(kind, token)</c> once; a token that
/// passes the checks of the version endpoint joins <c>doc:{kind}:{documentId}</c>, anything else or a second call answers
/// <c>{ watching: false }</c> and closes. The token is never logged. The limits of decision 3: open connections per IP, a close
/// when <c>Watch</c> does not come in time, and the message size (set on the hub's options). A change saved while <c>Watch</c> reads
/// the document, before the connection is in the group, sends its hint to nobody: the page reads <c>version</c> once after
/// <c>{ watching: true }</c>.
/// </summary>
internal sealed partial class CustomerHub(
    PublicEstimateQueryHandler estimates,
    PublicInvoiceQueryHandler invoices,
    CustomerConnectionCounter counter,
    IOptions<CustomerHubOptions> options,
    ILogger<CustomerHub> logger) : Hub
{
    private const string UnknownIp = "unknown";

    // How long a refused Watch leaves its answer to reach the page before the close: an abort at once would drop the answer.
    private static readonly TimeSpan AnswerGrace = TimeSpan.FromMilliseconds(200);

    public override async Task OnConnectedAsync()
    {
        var settings = options.Value;
        var state = new ConnectionState(ClientIp(Context));
        Context.Items[typeof(ConnectionState)] = state;

        // Over the limit: closed at once and not counted, so its close takes nothing off.
        if (!counter.TryAdd(state.ClientIp, settings.MaxConnectionsPerIp))
        {
            Context.Abort();
            return;
        }

        state.Counted = true;
        _ = CloseUnlessWatchedAsync(Context, state, settings.WatchTimeout);
        await base.OnConnectedAsync();
    }

    public override async Task OnDisconnectedAsync(Exception? exception)
    {
        if (Context.Items.TryGetValue(typeof(ConnectionState), out var item) && item is ConnectionState { Counted: true } state)
        {
            state.Counted = false;
            counter.Remove(state.ClientIp);
        }

        await base.OnDisconnectedAsync(exception);
    }

    /// <summary>Starts watching the document of an Estimate's or an Invoice's link.</summary>
    /// <param name="kind"><c>estimate</c> or <c>invoice</c>.</param>
    /// <param name="token">The token of the link.</param>
    public async Task<WatchResult> Watch(string kind, string token)
    {
        var state = Context.Items.TryGetValue(typeof(ConnectionState), out var item) ? item as ConnectionState : null;

        // Once per connection: a second call, valid or not, ends it (the hub runs one call of a connection at a time).
        if (state is null || state.WatchCalled)
        {
            return Refuse();
        }

        state.WatchCalled = true;

        // The lookup and the join get as long as a silent connection does: a database that does not answer ends in a refusal, not in
        // an open connection that holds its per-IP slot.
        using var timeout = CancellationTokenSource.CreateLinkedTokenSource(Context.ConnectionAborted);
        timeout.CancelAfter(options.Value.WatchTimeout);

        try
        {
            var documentKind = RealtimeContract.ParseKind(kind);
            var documentId = documentKind switch
            {
                RealtimeDocumentKind.Estimate => await estimates.FindWatchTargetAsync(new PublicEstimateQuery(token ?? string.Empty), timeout.Token),
                RealtimeDocumentKind.Invoice => await invoices.FindWatchTargetAsync(new PublicInvoiceQuery(token ?? string.Empty), timeout.Token),
                _ => null,
            };

            if (documentKind is not { } watchedKind || documentId is not { } watchedId)
            {
                return Refuse();
            }

            await Groups.AddToGroupAsync(Context.ConnectionId, RealtimeContract.DocumentGroup(watchedKind, watchedId), timeout.Token);
            return new WatchResult(true);
        }
#pragma warning disable CA1031 // Any failure of the lookup or the join (a database outage, the timeout) refuses the Watch and closes the connection.
        catch (Exception exception) when (!Context.ConnectionAborted.IsCancellationRequested)
#pragma warning restore CA1031
        {
            LogWatchFailed(logger, exception);
            return Refuse();
        }
    }

    [LoggerMessage(Level = LogLevel.Warning, Message = "Customer hub Watch failed; the connection is closed.")]
    private static partial void LogWatchFailed(ILogger logger, Exception exception);

    // The answer is written when the call returns, so the close comes a moment later: an abort now would drop the answer.
    private WatchResult Refuse()
    {
        _ = AbortAfterAsync(Context, AnswerGrace);
        return new WatchResult(false);
    }

    private static string ClientIp(HubCallerContext context) =>
        context.GetHttpContext()?.Connection.RemoteIpAddress?.ToString() ?? UnknownIp;

    // Runs past this hub instance (one per call): it holds only the connection's context, which lives as long as the connection.
    // Checks that Watch was called, not that it finished: a Watch still reading the document is in time, and a refused one closes
    // the connection itself.
    private static async Task CloseUnlessWatchedAsync(HubCallerContext context, ConnectionState state, TimeSpan timeout)
    {
        try
        {
            await Task.Delay(timeout, context.ConnectionAborted);
        }
        catch (OperationCanceledException)
        {
            return;
        }

        if (!state.WatchCalled)
        {
            context.Abort();
        }
    }

    private static async Task AbortAfterAsync(HubCallerContext context, TimeSpan delay)
    {
        try
        {
            await Task.Delay(delay, context.ConnectionAborted);
        }
        catch (OperationCanceledException)
        {
            return;
        }

        context.Abort();
    }

    // What the hub keeps of one connection between its calls, in the connection's Items.
    // WatchCalled is read by the timer on another thread, so it is volatile.
    private sealed class ConnectionState(string clientIp)
    {
        private volatile bool _watchCalled;

        public string ClientIp { get; } = clientIp;

        public bool Counted { get; set; }

        public bool WatchCalled
        {
            get => _watchCalled;
            set => _watchCalled = value;
        }
    }
}