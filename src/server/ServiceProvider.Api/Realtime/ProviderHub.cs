using Microsoft.AspNetCore.SignalR;

namespace ServiceProvider.Api.Realtime;

/// <summary>
/// The signed-in Provider's hub (Story 6.7, live updates T1, section 2). Stub of part 1: a connection joins no group; the
/// implementation joins <c>provider:{providerId}</c> from the access token.
/// </summary>
public sealed class ProviderHub : Hub;
