using ServiceProvider.Domain;

namespace ServiceProvider.Domain.Tests;

/// <summary>The creation time a version-7 GUID carries (Design Note BUG-020).</summary>
public sealed class GuidV7Tests
{
    [Fact]
    public void TimeOf_reads_the_first_48_bits_as_Unix_milliseconds()
    {
        // The first 12 hex digits, 0x01936F1E6A3C ms after 1970, are 2024-11-27 19:34:44.540 UTC.
        var id = Guid.Parse("01936f1e-6a3c-7000-8000-000000000000");

        Assert.Equal(new DateTimeOffset(2024, 11, 27, 19, 34, 44, 540, TimeSpan.Zero), GuidV7.TimeOf(id));
    }

    [Fact]
    public void TimeOf_gives_back_the_time_a_version_7_id_was_made_with_to_the_millisecond()
    {
        var time = new DateTimeOffset(2026, 12, 10, 14, 30, 15, 123, TimeSpan.Zero);

        Assert.Equal(time, GuidV7.TimeOf(Guid.CreateVersion7(time)));
    }

    [Fact]
    public void TimeOf_is_null_for_a_GUID_of_another_version()
    {
        Assert.Null(GuidV7.TimeOf(Guid.NewGuid()));
        Assert.Null(GuidV7.TimeOf(Guid.Empty));
    }
}