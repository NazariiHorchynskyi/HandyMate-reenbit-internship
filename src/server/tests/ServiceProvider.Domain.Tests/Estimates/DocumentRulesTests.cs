using ServiceProvider.Domain.Estimates;

namespace ServiceProvider.Domain.Tests.Estimates;

public sealed class DocumentRulesTests
{
    [Fact]
    public void A_link_works_for_7_times_24_hours()
    {
        Assert.Equal(TimeSpan.FromHours(7 * 24), DocumentRules.LinkLifetime);
    }

    // Design Note 4.6-T1: a link works while now is before its expiry; at exactly the expiry it has expired.
    [Theory]
    [InlineData(-60, true)]
    [InlineData(-1, true)]
    [InlineData(0, false)]
    [InlineData(1, false)]
    public void A_link_works_only_before_its_expiry(int secondsFromExpiry, bool works)
    {
        var expiresAt = new DateTimeOffset(2026, 12, 11, 12, 0, 0, TimeSpan.Zero);

        Assert.Equal(works, DocumentRules.IsLinkWorking(expiresAt, expiresAt.AddSeconds(secondsFromExpiry)));
    }

    [Fact]
    public void Without_an_expiry_no_link_works()
    {
        Assert.False(DocumentRules.IsLinkWorking(null, DateTimeOffset.UnixEpoch));
    }

    // Design Note 4.8-T1: the comment of a rejection is trimmed at both ends, keeps its inner line breaks, and is null when blank.
    [Theory]
    [InlineData(null, null)]
    [InlineData("", null)]
    [InlineData(" \t\r\n ", null)]
    [InlineData("  Can you do $150?\n ", "Can you do $150?")]
    [InlineData("Line one\r\nLine two", "Line one\r\nLine two")]
    [InlineData("<b>Hi</b>", "<b>Hi</b>")]
    public void CleanComment_trims_keeps_inner_line_breaks_and_gives_null_when_blank(string? comment, string? expected)
    {
        Assert.Equal(expected, DocumentRules.CleanComment(comment));
    }
}