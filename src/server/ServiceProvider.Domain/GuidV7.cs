namespace ServiceProvider.Domain;

/// <summary>
/// The time a version-7 GUID carries (RFC 9562): its first 48 bits are the Unix time in milliseconds. Every entity makes
/// its id with <see cref="Guid.CreateVersion7(DateTimeOffset)"/> at the moment it is created, so the id tells when. The
/// Jobs list orders by it (Design Note BUG-020), because SQL Server sorts a <c>uniqueidentifier</c> by other bytes.
/// </summary>
public static class GuidV7
{
    /// <summary>The creation time in <paramref name="id"/>, in UTC to the millisecond; <c>null</c> when it isn't a version-7 GUID.</summary>
    public static DateTimeOffset? TimeOf(Guid id)
    {
        if (id.Version != 7)
        {
            return null;
        }

        Span<byte> bytes = stackalloc byte[16];
        id.TryWriteBytes(bytes, bigEndian: true, out _);
        long milliseconds = 0;
        for (var index = 0; index < 6; index++)
        {
            milliseconds = (milliseconds << 8) | bytes[index];
        }

        return DateTimeOffset.FromUnixTimeMilliseconds(milliseconds);
    }
}