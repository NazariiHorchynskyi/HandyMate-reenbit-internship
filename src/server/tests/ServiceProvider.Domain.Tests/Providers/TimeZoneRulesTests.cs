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

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData("Europe/Kyiv")]
    [InlineData("america/chicago")]
    [InlineData("US/Central")]
    [InlineData("America/Detroit")]
    [InlineData("UTC")]
    public void Find_returns_null_for_a_missing_zone_or_one_not_on_the_list(string? input)
    {
        Assert.Null(TimeZoneRules.Find(input));
    }
}