using ServiceProvider.Domain.Providers;

namespace ServiceProvider.Domain.Tests.Providers;

public sealed class ProviderTests
{
    private static readonly Guid UserId = Guid.NewGuid();
    private static readonly DateTimeOffset UtcNow = new(2026, 11, 3, 14, 30, 0, TimeSpan.Zero);
    private const string TimeZoneId = "America/Chicago";

    [Fact]
    public void Create_SetsUserTrialStartAndTimeZone()
    {
        var provider = Provider.Create(UserId, UtcNow, TimeZoneId);

        Assert.NotEqual(Guid.Empty, provider.Id);
        Assert.Equal(UserId, provider.UserId);
        Assert.Equal(UtcNow, provider.TrialStartedAt);
        Assert.Equal(UtcNow, provider.CreatedAt);
        Assert.Equal(TimeZoneId, provider.TimeZoneId);
    }

    [Fact]
    public void Create_GivesEachProviderANewId()
    {
        var first = Provider.Create(UserId, UtcNow, TimeZoneId);
        var second = Provider.Create(Guid.NewGuid(), UtcNow, TimeZoneId);

        Assert.NotEqual(first.Id, second.Id);
    }

    [Fact]
    public void Create_WithEmptyUserId_Throws()
    {
        Assert.Throws<ArgumentException>(() => Provider.Create(Guid.Empty, UtcNow, TimeZoneId));
    }

    [Fact]
    public void Create_WithNonUtcTime_Throws()
    {
        var kyivTime = new DateTimeOffset(2026, 11, 3, 16, 30, 0, TimeSpan.FromHours(2));

        Assert.Throws<ArgumentException>(() => Provider.Create(UserId, kyivTime, TimeZoneId));
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    public void Create_WithBlankTimeZone_Throws(string timeZoneId)
    {
        Assert.Throws<ArgumentException>(() => Provider.Create(UserId, UtcNow, timeZoneId));
    }
}