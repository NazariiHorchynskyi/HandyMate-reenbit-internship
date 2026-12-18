using Microsoft.AspNetCore.SignalR;

namespace ServiceProvider.Api.Realtime;

/// <summary>
/// The Customer's anonymous hub (Story 6.7, live updates T1, section 2). Stub of part 1: <c>Watch</c> refuses every call and the hub
/// joins no group; the implementation checks the link's token, joins the document's group and applies the limits.
/// </summary>
internal sealed class CustomerHub : Hub
{
    /// <summary>Starts watching the document of an Estimate's or an Invoice's link.</summary>
    /// <param name="kind"><c>estimate</c> or <c>invoice</c>.</param>
    /// <param name="token">The token of the link.</param>
    public Task<WatchResult> Watch(string kind, string token) => Task.FromResult(new WatchResult(Context is null));
}
