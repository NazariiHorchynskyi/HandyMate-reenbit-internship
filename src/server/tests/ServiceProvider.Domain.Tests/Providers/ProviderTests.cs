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

    [Fact]
    public void Create_starts_with_an_empty_profile_at_version_0()
    {
        var provider = NewProvider();

        Assert.Null(provider.BusinessName);
        Assert.Empty(provider.Phones);
        Assert.True(provider.Address.IsEmpty);
        Assert.Equal(0, provider.Version);
        Assert.False(provider.IsReadyToSend);
    }

    [Fact]
    public void CompleteOnboarding_sets_the_name_and_the_normalized_phone_and_raises_the_version()
    {
        var provider = NewProvider();

        provider.CompleteOnboarding("  Ace Handyman  ", "(555) 234-5678");

        Assert.Equal("Ace Handyman", provider.BusinessName);
        Assert.Equal(["5552345678"], Numbers(provider));
        Assert.Equal(0, Assert.Single(provider.Phones).Position);
        Assert.Equal(1, provider.Version);
        Assert.True(provider.IsReadyToSend);
    }

    [Fact]
    public void CompleteOnboarding_again_replaces_the_first_phone_and_keeps_the_others()
    {
        var provider = NewProvider();
        provider.UpdateProfile("Ace", ["5552345678", "5553456789", "5554567890"], null);

        provider.CompleteOnboarding("Ace Plumbing", "555-222-3333");

        Assert.Equal("Ace Plumbing", provider.BusinessName);
        Assert.Equal(["5552223333", "5553456789", "5554567890"], Numbers(provider));
        Assert.Equal(2, provider.Version);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public void CompleteOnboarding_without_a_name_keeps_no_name(string? businessName)
    {
        var provider = NewProvider();

        provider.CompleteOnboarding(businessName, "5552345678");

        Assert.Null(provider.BusinessName);
        Assert.False(provider.IsReadyToSend);
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData("123")]
    [InlineData("0552345678")]
    public void CompleteOnboarding_with_a_missing_or_invalid_phone_throws(string phone)
    {
        var provider = NewProvider();

        Assert.Throws<ArgumentException>(() => provider.CompleteOnboarding("Ace", phone));
        Assert.Equal(0, provider.Version);
    }

    [Fact]
    public void Business_name_of_exactly_the_limit_is_accepted_and_one_more_throws()
    {
        var provider = NewProvider();
        var longest = new string('a', CompanyProfileRules.BusinessNameMaxLength);

        provider.CompleteOnboarding(longest, "5552345678");

        Assert.Equal(longest, provider.BusinessName);
        Assert.Throws<ArgumentException>(() => provider.CompleteOnboarding(longest + "a", "5552345678"));
        Assert.Throws<ArgumentException>(() => provider.UpdateProfile(longest + "a", ["5552345678"], null));
        Assert.Equal(1, provider.Version);
    }

    [Fact]
    public void UpdateProfile_replaces_name_phones_in_the_sent_order_and_address()
    {
        var provider = NewProvider();
        provider.CompleteOnboarding("Ace", "5552345678");
        var address = PostalAddress.Create("12 Main St", null, "Austin", "TX", "78701");

        provider.UpdateProfile("Ace Cleaning", ["(555) 999-8888", "555.234.5678", "+1 555 777 6666"], address);

        Assert.Equal("Ace Cleaning", provider.BusinessName);
        Assert.Equal(["5559998888", "5552345678", "5557776666"], Numbers(provider));
        Assert.Equal([0, 1, 2], provider.Phones.Select(phone => phone.Position));
        Assert.Equal(address, provider.Address);
        Assert.Equal(2, provider.Version);
    }

    [Fact]
    public void UpdateProfile_with_fewer_phones_drops_the_rest()
    {
        var provider = NewProvider();
        provider.UpdateProfile("Ace", ["5552345678", "5553456789", "5554567890"], null);

        provider.UpdateProfile("Ace", ["5554567890"], null);

        Assert.Equal(["5554567890"], Numbers(provider));
        Assert.Equal(0, Assert.Single(provider.Phones).Position);
    }

    [Fact]
    public void UpdateProfile_without_an_address_clears_it()
    {
        var provider = NewProvider();
        provider.UpdateProfile("Ace", ["5552345678"], PostalAddress.Create(null, null, "Austin", null, null));

        provider.UpdateProfile("Ace", ["5552345678"], null);

        Assert.True(provider.Address.IsEmpty);
    }

    [Fact]
    public void UpdateProfile_cannot_remove_the_last_phone()
    {
        var provider = NewProvider();
        provider.CompleteOnboarding("Ace", "5552345678");

        Assert.Throws<ArgumentException>(() => provider.UpdateProfile("Ace", [], null));
        Assert.Equal(["5552345678"], Numbers(provider));
        Assert.Equal(1, provider.Version);
    }

    [Fact]
    public void UpdateProfile_accepts_the_maximum_of_phones_and_refuses_one_more()
    {
        var provider = NewProvider();
        var phones = Enumerable.Range(0, CompanyProfileRules.MaxPhones + 1).Select(i => $"55523456{i:D2}").ToArray();

        provider.UpdateProfile("Ace", phones[..CompanyProfileRules.MaxPhones], null);

        Assert.Equal(CompanyProfileRules.MaxPhones, provider.Phones.Count);
        Assert.Throws<ArgumentException>(() => provider.UpdateProfile("Ace", phones, null));
    }

    [Fact]
    public void UpdateProfile_with_an_invalid_phone_throws_and_changes_nothing()
    {
        var provider = NewProvider();
        provider.CompleteOnboarding("Ace", "5552345678");

        Assert.Throws<ArgumentException>(() => provider.UpdateProfile("Other", ["5553456789", "123"], null));
        Assert.Equal("Ace", provider.BusinessName);
        Assert.Equal(["5552345678"], Numbers(provider));
        Assert.Equal(1, provider.Version);
    }

    [Fact]
    public void Every_change_raises_the_version_by_one()
    {
        var provider = NewProvider();

        provider.CompleteOnboarding("Ace", "5552345678");
        provider.UpdateProfile("Ace", ["5552345678"], null);
        provider.UpdateProfile("Ace", ["5552345678"], null);
        provider.CompleteOnboarding("Ace", "5552345678");

        Assert.Equal(4, provider.Version);
    }

    [Theory]
    [InlineData(null, false, false)]
    [InlineData(null, true, false)]
    [InlineData("Ace", false, false)]
    [InlineData("Ace", true, true)]
    public void IsReadyToSend_needs_a_name_and_a_phone(string? businessName, bool hasPhone, bool expected)
    {
        var provider = NewProvider();
        if (hasPhone)
        {
            provider.CompleteOnboarding(businessName, "5552345678");
        }
        else if (businessName is not null)
        {
            // The methods always save a phone, so a name without one is set directly, like a row read from the database.
            typeof(Provider).GetProperty(nameof(Provider.BusinessName))!.SetValue(provider, businessName);
        }

        Assert.Equal(expected, provider.IsReadyToSend);
    }

    private static Provider NewProvider() => Provider.Create(UserId, UtcNow, TimeZoneId);

    private static string[] Numbers(Provider provider) => [.. provider.Phones.Select(phone => phone.Number)];
}