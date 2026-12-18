namespace ServiceProvider.Api.Realtime;

/// <summary>
/// The open Customer hub connections per client IP, in memory (Story 6.7, live updates T1, decision 3): enough for one replica; more
/// replicas need it moved with the backplane (decision 9). A singleton; only a connection that was counted is taken off again.
/// </summary>
internal sealed class CustomerConnectionCounter
{
    private readonly Dictionary<string, int> _open = new(StringComparer.Ordinal);
    private readonly Lock _gate = new();

    /// <summary>Counts one more connection from <paramref name="clientIp"/>; false, counting nothing, when it already has <paramref name="limit"/>.</summary>
    public bool TryAdd(string clientIp, int limit)
    {
        lock (_gate)
        {
            var open = _open.GetValueOrDefault(clientIp);
            if (open >= limit)
            {
                return false;
            }

            _open[clientIp] = open + 1;
            return true;
        }
    }

    /// <summary>Takes one counted connection of <paramref name="clientIp"/> off.</summary>
    public void Remove(string clientIp)
    {
        lock (_gate)
        {
            if (!_open.TryGetValue(clientIp, out var open))
            {
                return;
            }

            // An IP with no open connection leaves the map, so it does not grow with every address ever seen.
            if (open <= 1)
            {
                _open.Remove(clientIp);
            }
            else
            {
                _open[clientIp] = open - 1;
            }
        }
    }
}