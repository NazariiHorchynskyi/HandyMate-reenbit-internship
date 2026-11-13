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
        Assert.Null(provider.Address);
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
        provider.UpdateProfile("Ace", ["5552345678", "5553456789"], "12 Main St");

        provider.CompleteOnboarding("Ace Plumbing", "555-222-3333");

        Assert.Equal("Ace Plumbing", provider.BusinessName);
        Assert.Equal(["5552223333", "5553456789"], Numbers(provider));
        Assert.Equal("12 Main St", provider.Address);
        Assert.Equal(2, provider.Version);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public void CompleteOnboarding_without_a_name_throws_and_changes_nothing(string? businessName)
    {
        var provider = NewProvider();

        Assert.Throws<ArgumentException>(() => provider.CompleteOnboarding(businessName!, "5552345678"));
        Assert.Null(provider.BusinessName);
        Assert.Empty(provider.Phones);
        Assert.Equal(0, provider.Version);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public void UpdateProfile_without_a_name_throws_and_changes_nothing(string? businessName)
    {
        var provider = NewProvider();
        provider.CompleteOnboarding("Ace", "5552345678");

        Assert.Throws<ArgumentException>(() => provider.UpdateProfile(businessName!, ["5553456789"], "12 Main St"));
        Assert.Equal("Ace", provider.BusinessName);
        Assert.Equal(["5552345678"], Numbers(provider));
        Assert.Null(provider.Address);
        Assert.Equal(1, provider.Version);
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
    public void UpdateProfile_replaces_name_phones_in_the_sent_order_and_the_cleaned_address()
    {
        var provider = NewProvider();
        provider.CompleteOnboarding("Ace", "5552345678");

        provider.UpdateProfile("  Ace Cleaning ", ["(555) 999-8888", "+1 555.234.5678"], "  12  Main St,\tApt 4 ");

        Assert.Equal("Ace Cleaning", provider.BusinessName);
        Assert.Equal(["5559998888", "5552345678"], Numbers(provider));
        Assert.Equal([0, 1], provider.Phones.Select(phone => phone.Position));
        Assert.Equal("12 Main St, Apt 4", provider.Address);
        Assert.Equal(2, provider.Version);
    }

    [Fact]
    public void UpdateProfile_turns_curly_quotes_in_the_address_into_straight_ones()
    {
        var provider = NewProvider();

        provider.UpdateProfile("Ace", ["5552345678"], "12 O\u2019Brien St, \u201CThe Barn\u201D");

        Assert.Equal("12 O'Brien St, \"The Barn\"", provider.Address);
    }

    [Fact]
    public void UpdateProfile_with_fewer_phones_drops_the_rest()
    {
        var provider = NewProvider();
        provider.UpdateProfile("Ace", ["5552345678", "5553456789"], null);

        provider.UpdateProfile("Ace", ["5553456789"], null);

        Assert.Equal(["5553456789"], Numbers(provider));
        Assert.Equal(0, Assert.Single(provider.Phones).Position);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData(" \t\r\n ")]
    public void UpdateProfile_without_an_address_clears_it(string? address)
    {
        var provider = NewProvider();
        provider.UpdateProfile("Ace", ["5552345678"], "12 Main St");

        provider.UpdateProfile("Ace", ["5552345678"], address);

        Assert.Null(provider.Address);
    }

    [Fact]
    public void Address_of_exactly_the_limit_after_cleanup_is_accepted_and_one_more_throws()
    {
        var provider = NewProvider();
        var longest = new string('a', CompanyProfileRules.AddressMaxLength);

        // The spaces around it are cleaned up first, so they do not count.
        provider.UpdateProfile("Ace", ["5552345678"], $"   {longest}   ");

        Assert.Equal(longest, provider.Address);
        Assert.Throws<ArgumentException>(() => provider.UpdateProfile("Ace", ["5552345678"], longest + "a"));
        Assert.Equal(longest, provider.Address);
        Assert.Equal(1, provider.Version);
    }

    [Fact]
    public void Address_whose_runs_of_spaces_collapse_to_the_limit_is_accepted()
    {
        var provider = NewProvider();

        // 20 words of 4 letters with 4 spaces between them, then "!": 157 characters as typed, 100 cleaned up.
        var typed = string.Join("    ", Enumerable.Repeat("abcd", 20)) + "!";

        provider.UpdateProfile("Ace", ["5552345678"], typed);

        Assert.Equal(CompanyProfileRules.AddressMaxLength, provider.Address!.Length);
    }

    [Theory]
    [InlineData("Apt #4")]
    [InlineData("5 Calle Pe\u00F1a")]
    [InlineData("12 Caf\u00E9 St")]
    [InlineData("a@b")]
    public void UpdateProfile_with_a_character_that_is_not_allowed_throws_and_changes_nothing(string address)
    {
        var provider = NewProvider();
        provider.UpdateProfile("Ace", ["5552345678"], "12 Main St");

        Assert.Throws<ArgumentException>(() => provider.UpdateProfile("Other", ["5553456789"], address));
        Assert.Equal("Ace", provider.BusinessName);
        Assert.Equal(["5552345678"], Numbers(provider));
        Assert.Equal("12 Main St", provider.Address);
        Assert.Equal(1, provider.Version);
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
    public void UpdateProfile_accepts_2_phones_and_refuses_3()
    {
        var provider = NewProvider();

        provider.UpdateProfile("Ace", ["5552345678", "5553456789"], null);

        Assert.Equal(2, CompanyProfileRules.MaxPhones);
        Assert.Equal(2, provider.Phones.Count);
        Assert.Throws<ArgumentException>(
            () => provider.UpdateProfile("Ace", ["5552345678", "5553456789", "5554567890"], null));
        Assert.Equal(["5552345678", "5553456789"], Numbers(provider));
        Assert.Equal(1, provider.Version);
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
            provider.CompleteOnboarding("Ace", "5552345678");
        }

        // The methods always save both a name and a phone, so the name is set directly to check each combination of
        // the rule (a name and at least one phone), without relying on the methods having required the name.
        typeof(Provider).GetProperty(nameof(Provider.BusinessName))!.SetValue(provider, businessName);

        Assert.Equal(expected, provider.IsReadyToSend);
    }

    [Fact]
    public void A_new_Provider_has_no_logo()
    {
        Assert.Null(NewProvider().LogoBlobName);
    }

    [Fact]
    public void SetLogo_keeps_the_blob_name_and_raises_the_version_by_1()
    {
        var provider = NewProvider();
        var blobName = $"{provider.Id}/{Guid.NewGuid()}.png";

        provider.SetLogo(blobName);

        Assert.Equal(blobName, provider.LogoBlobName);
        Assert.Equal(1, provider.Version);
    }

    [Fact]
    public void SetLogo_again_replaces_the_blob_name_and_raises_the_version_again()
    {
        var provider = NewProvider();
        provider.SetLogo("a/1.png");

        provider.SetLogo("a/2.jpg");

        Assert.Equal("a/2.jpg", provider.LogoBlobName);
        Assert.Equal(2, provider.Version);
    }

    [Fact]
    public void SetLogo_leaves_the_rest_of_the_profile_alone()
    {
        var provider = NewProvider();
        provider.UpdateProfile("Ace", ["5552345678"], "12 Main St");

        provider.SetLogo("a/1.png");

        Assert.Equal("Ace", provider.BusinessName);
        Assert.Equal(["5552345678"], Numbers(provider));
        Assert.Equal("12 Main St", provider.Address);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public void SetLogo_without_a_blob_name_throws_and_changes_nothing(string? blobName)
    {
        var provider = NewProvider();

        Assert.ThrowsAny<ArgumentException>(() => provider.SetLogo(blobName!));

        Assert.Null(provider.LogoBlobName);
        Assert.Equal(0, provider.Version);
    }

    [Fact]
    public void SetLogo_accepts_a_name_of_200_characters_and_refuses_201()
    {
        var provider = NewProvider();

        provider.SetLogo(new string('a', 200));
        Assert.Throws<ArgumentException>(() => provider.SetLogo(new string('a', 201)));

        Assert.Equal(new string('a', 200), provider.LogoBlobName);
        Assert.Equal(1, provider.Version);
    }

    [Fact]
    public void RemoveLogo_clears_the_blob_name_and_raises_the_version_by_1()
    {
        var provider = NewProvider();
        provider.SetLogo("a/1.png");

        provider.RemoveLogo();

        Assert.Null(provider.LogoBlobName);
        Assert.Equal(2, provider.Version);
    }

    private static Provider NewProvider() => Provider.Create(UserId, UtcNow, TimeZoneId);

    private static string[] Numbers(Provider provider) => [.. provider.Phones.Select(phone => phone.Number)];
}