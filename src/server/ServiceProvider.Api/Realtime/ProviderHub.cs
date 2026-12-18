using Microsoft.AspNetCore.SignalR;
using Microsoft.Extensions.Options;

using ServiceProvider.Api.Auth;
using ServiceProvider.Application.Auth.Sessions;

namespace ServiceProvider.Api.Realtime;

/// <summary>
/// The signed-in Provider's hub (Story 6.7, live updates T1, section 2): the access token is checked as on every endpoint (the
/// revoked session too), and the connection joins <c>provider:{providerId}</c> from the token. The client only listens for
/// <c>NotificationCreated</c>; the hub has no methods. The session is asked again every <see cref="ProviderHubOptions.SessionCheckInterval"/>,
/// so a sign-out or a password change closes an open connection within that time, not when the access token expires. A check that
/// fails (an error, or no answer within the interval) keeps the connection, but <see cref="ProviderHubOptions.MaxFailedSessionChecks"/>
/// failures in a row close it.
/// </summary>
internal sealed partial class ProviderHub(IServiceScopeFactory scopeFactory, IOptions<ProviderHubOptions> options, ILogger<ProviderHub> logger) : Hub
{
    private enum SessionCheck
    {
        Active,
        Ended,
        Failed,
    }

    public override async Task OnConnectedAsync()
    {
        // The token check already refused a token without a valid provider_id, so a missing one is a bug: the connection closes.
        if (HttpCurrentProvider.ReadProviderId(Context.User) is not { } providerId
            || Context.User is not { } user
            || !UserClaims.TryGetUserId(user, out var userId)
            || !UserClaims.TryGetSessionId(user, out var sessionId))
        {
            Context.Abort();
            return;
        }

        await Groups.AddToGroupAsync(Context.ConnectionId, RealtimeContract.ProviderGroup(providerId), Context.ConnectionAborted);
        _ = CloseWhenSessionEndsAsync(Context, scopeFactory, logger, userId, sessionId, options.Value);
        await base.OnConnectedAsync();
    }

    // Runs past this hub instance (one per call): it holds only the connection's context, which lives as long as the connection.
    private static async Task CloseWhenSessionEndsAsync(
        HubCallerContext context,
        IServiceScopeFactory scopeFactory,
        ILogger logger,
        Guid userId,
        Guid sessionId,
        ProviderHubOptions settings)
    {
        using var timer = new PeriodicTimer(settings.SessionCheckInterval);
        var failedChecks = 0;
        try
        {
            while (await timer.WaitForNextTickAsync(context.ConnectionAborted))
            {
                var check = await CheckSessionAsync(scopeFactory, logger, userId, sessionId, settings.SessionCheckInterval, context.ConnectionAborted);
                if (check == SessionCheck.Active)
                {
                    failedChecks = 0;
                    continue;
                }

                if (check == SessionCheck.Failed && ++failedChecks < settings.MaxFailedSessionChecks)
                {
                    continue;
                }

                if (check == SessionCheck.Failed)
                {
                    LogSessionCheckGaveUp(logger, failedChecks);
                }

                context.Abort();
                return;
            }
        }
        catch (OperationCanceledException)
        {
            // The connection closed on its own.
        }
    }

    // A database error is not a revoked session: one failed check keeps the connection, and the next check asks again. A check
    // that gets no answer within the interval fails too, so a database that hangs cannot stop the checks.
    private static async Task<SessionCheck> CheckSessionAsync(
        IServiceScopeFactory scopeFactory,
        ILogger logger,
        Guid userId,
        Guid sessionId,
        TimeSpan timeout,
        CancellationToken connectionAborted)
    {
        using var timeoutSource = CancellationTokenSource.CreateLinkedTokenSource(connectionAborted);
        timeoutSource.CancelAfter(timeout);
        try
        {
            await using var scope = scopeFactory.CreateAsyncScope();
            var sessions = scope.ServiceProvider.GetRequiredService<IRefreshTokenStore>();
            return await sessions.IsSessionActiveAsync(userId, sessionId, timeoutSource.Token) ? SessionCheck.Active : SessionCheck.Ended;
        }
        catch (OperationCanceledException) when (connectionAborted.IsCancellationRequested)
        {
            throw;
        }
#pragma warning disable CA1031 // Any failure of the check, a timeout too, counts as one failed check.
        catch (Exception exception)
#pragma warning restore CA1031
        {
            LogSessionCheckFailed(logger, exception);
            return SessionCheck.Failed;
        }
    }

    [LoggerMessage(Level = LogLevel.Warning, Message = "Provider hub session check failed; the connection stays open until the next check.")]
    private static partial void LogSessionCheckFailed(ILogger logger, Exception exception);

    [LoggerMessage(Level = LogLevel.Error, Message = "Provider hub session check failed {FailedChecks} times in a row; the connection is closed.")]
    private static partial void LogSessionCheckGaveUp(ILogger logger, int failedChecks);
}