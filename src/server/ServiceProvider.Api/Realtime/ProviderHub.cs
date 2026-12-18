using Microsoft.AspNetCore.SignalR;

using ServiceProvider.Api.Auth;

namespace ServiceProvider.Api.Realtime;

/// <summary>
/// The signed-in Provider's hub (Story 6.7, live updates T1, section 2): the access token is checked as on every endpoint (the
/// revoked session too), and the connection joins <c>provider:{providerId}</c> from the token. The client only listens for
/// <c>NotificationCreated</c>; the hub has no methods.
/// </summary>
public sealed class ProviderHub : Hub
{
    public override async Task OnConnectedAsync()
    {
        // The token check already refused a token without a valid provider_id, so a missing one is a bug: the connection closes.
        if (HttpCurrentProvider.ReadProviderId(Context.User) is not { } providerId)
        {
            Context.Abort();
            return;
        }

        await Groups.AddToGroupAsync(Context.ConnectionId, RealtimeContract.ProviderGroup(providerId), Context.ConnectionAborted);
        await base.OnConnectedAsync();
    }
}