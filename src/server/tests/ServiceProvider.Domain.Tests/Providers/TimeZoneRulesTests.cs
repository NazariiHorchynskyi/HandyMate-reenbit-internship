using ServiceProvider.Domain.Providers;

namespace ServiceProvider.Domain.Tests.Providers;

public sealed class TimeZoneRulesTests
{
    [Fact]
    public void The_list_is_the_11_US_time_zones()
    {
        Assert.Equal(
            [
                "America/Puerto_Rico",
                "America/New_York",
                "America/Chicago",
                "America/Denver",
                "America/Phoenix",
                "America/Los_Angeles",
                "America/Anchorage",
                "America/Adak",
                "Pacific/Honolulu",
                "Pacific/Pago_Pago",
                "Pacific/Guam",
            ],
            TimeZoneRules.SupportedIds);
    }

    [Theory]
    [InlineData("America/Chicago", "America/Chicago")]
    [InlineData("  Pacific/Honolulu ", "Pacific/Honolulu")]
    [InlineData("America/Puerto_Rico", "America/Puerto_Rico")]
    [InlineData("Pacific/Guam", "Pacific/Guam")]
    public void Find_returns_the_id_on_the_list_after_trimming(string input, string expected)
    {
        Assert.Equal(expected, TimeZoneRules.Find(input));
    }

    // The same examples as in the client's us-time-zones.spec.ts, so the two copies of the rule stay equal.
    [Theory]
    [InlineData("America/Detroit", "America/New_York")]
    [InlineData("America/Indiana/Indianapolis", "America/New_York")]
    [InlineData("America/Kentucky/Louisville", "America/New_York")]
    [InlineData("US/Central", "America/Chicago")]
    [InlineData("US/Pacific", "America/Los_Angeles")]
    [InlineData(" America/Boise ", "America/Denver")]
    [InlineData("America/Juneau", "America/Anchorage")]
    [InlineData("America/Toronto", "America/New_York")]
    [InlineData("Australia/Brisbane", "Pacific/Guam")]
    public void Find_returns_the_listed_zone_with_the_same_offsets_in_January_and_July(string input, string expected)
    {
        Assert.Equal(expected, TimeZoneRules.Find(input));
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData("Europe/Kyiv")]
    [InlineData("Asia/Tokyo")]
    [InlineData("america/chicago")] // the client matches it; it then sees that Eastern was stored
    [InlineData("Eastern Standard Time")] // a Windows id, not IANA
    [InlineData("Mars/Olympus_Mons")]
    [InlineData("UTC")]
    public void Find_returns_null_for_a_missing_zone_or_one_with_no_match(string? input)
    {
        Assert.Null(TimeZoneRules.Find(input));
    }
}