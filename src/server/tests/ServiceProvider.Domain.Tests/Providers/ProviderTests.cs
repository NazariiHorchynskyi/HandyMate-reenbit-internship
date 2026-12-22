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
    public void Create_has_no_profile_email_unless_one_is_given()
    {
        Assert.Null(Provider.Create(UserId, UtcNow, TimeZoneId).ProfileEmail);
        Assert.Equal("a@b.com", Provider.Create(UserId, UtcNow, TimeZoneId, "  a@b.com ").ProfileEmail);
        Assert.Null(Provider.Create(UserId, UtcNow, TimeZoneId, "   ").ProfileEmail);
        Assert.Equal(0, Provider.Create(UserId, UtcNow, TimeZoneId, "a@b.com").Version);
    }

    [Fact]
    public void Create_with_a_profile_email_over_254_characters_throws()
    {
        Assert.Throws<ArgumentException>(() => Provider.Create(UserId, UtcNow, TimeZoneId, new string('a', 255)));
        Assert.Equal(254, Provider.Create(UserId, UtcNow, TimeZoneId, new string('a', 254)).ProfileEmail!.Length);
    }

    [Fact]
    public void UpdateProfile_sets_the_email_trimmed_and_as_typed_and_raises_the_version()
    {
        var provider = NewProvider();

        provider.UpdateProfile("Ace", ["5552345678"], null, "  Ace.Team@Example.com ");

        Assert.Equal("Ace.Team@Example.com", provider.ProfileEmail);
        Assert.Equal(1, provider.Version);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public void UpdateProfile_with_a_missing_or_empty_email_clears_it(string? email)
    {
        var provider = Provider.Create(UserId, UtcNow, TimeZoneId, "a@b.com");

        provider.UpdateProfile("Ace", ["5552345678"], null, email);

        Assert.Null(provider.ProfileEmail);
        Assert.Equal(1, provider.Version);
    }

    [Fact]
    public void UpdateProfile_with_an_email_over_254_characters_throws_and_changes_nothing()
    {
        var provider = Provider.Create(UserId, UtcNow, TimeZoneId, "a@b.com");

        provider.UpdateProfile("Ace", ["5552345678"], null, new string('a', 254));
        Assert.Throws<ArgumentException>(() => provider.UpdateProfile("Other", ["5553456789"], null, new string('a', 255)));

        Assert.Equal("Ace", provider.BusinessName);
        Assert.Equal(254, provider.ProfileEmail!.Length);
        Assert.Equal(1, provider.Version);
    }

    [Fact]
    public void CompleteOnboarding_keeps_the_profile_email()
    {
        var provider = Provider.Create(UserId, UtcNow, TimeZoneId, "a@b.com");

        provider.CompleteOnboarding("Ace", "5552345678");

        Assert.Equal("a@b.com", provider.ProfileEmail);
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
        provider.UpdateProfile("Ace", ["5552345678", "5553456789"], "12 Main St", null);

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

        Assert.Throws<ArgumentException>(() => provider.UpdateProfile(businessName!, ["5553456789"], "12 Main St", null));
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
        Assert.Throws<ArgumentException>(() => provider.UpdateProfile(longest + "a", ["5552345678"], null, null));
        Assert.Equal(1, provider.Version);
    }

    [Fact]
    public void UpdateProfile_replaces_name_phones_in_the_sent_order_and_the_cleaned_address()
    {
        var provider = NewProvider();
        provider.CompleteOnboarding("Ace", "5552345678");

        provider.UpdateProfile("  Ace Cleaning ", ["(555) 999-8888", "+1 555.234.5678"], "  12  Main St,\tApt 4 ", null);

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

        provider.UpdateProfile("Ace", ["5552345678"], "12 O\u2019Brien St, \u201CThe Barn\u201D", null);

        Assert.Equal("12 O'Brien St, \"The Barn\"", provider.Address);
    }

    [Fact]
    public void UpdateProfile_with_fewer_phones_drops_the_rest()
    {
        var provider = NewProvider();
        provider.UpdateProfile("Ace", ["5552345678", "5553456789"], null, null);

        provider.UpdateProfile("Ace", ["5553456789"], null, null);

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
        provider.UpdateProfile("Ace", ["5552345678"], "12 Main St", null);

        provider.UpdateProfile("Ace", ["5552345678"], address, null);

        Assert.Null(provider.Address);
    }

    [Fact]
    public void Address_of_exactly_the_limit_after_cleanup_is_accepted_and_one_more_throws()
    {
        var provider = NewProvider();
        var longest = new string('a', CompanyProfileRules.AddressMaxLength);

        // The spaces around it are cleaned up first, so they do not count.
        provider.UpdateProfile("Ace", ["5552345678"], $"   {longest}   ", null);

        Assert.Equal(longest, provider.Address);
        Assert.Throws<ArgumentException>(() => provider.UpdateProfile("Ace", ["5552345678"], longest + "a", null));
        Assert.Equal(longest, provider.Address);
        Assert.Equal(1, provider.Version);
    }

    [Fact]
    public void Address_whose_runs_of_spaces_collapse_to_the_limit_is_accepted()
    {
        var provider = NewProvider();

        // 20 words of 4 letters with 4 spaces between them, then "!": 157 characters as typed, 100 cleaned up.
        var typed = string.Join("    ", Enumerable.Repeat("abcd", 20)) + "!";

        provider.UpdateProfile("Ace", ["5552345678"], typed, null);

        Assert.Equal(CompanyProfileRules.AddressMaxLength, provider.Address!.Length);
    }

    [Fact]
    public void The_business_name_is_saved_in_its_cleaned_up_form()
    {
        var provider = NewProvider();

        provider.CompleteOnboarding("  Joe\u2019s   Plumbing ", "5552345678");
        Assert.Equal("Joe's Plumbing", provider.BusinessName);

        provider.UpdateProfile("Ace \u2014 Austin", ["5552345678"], null, null);
        Assert.Equal("Ace - Austin", provider.BusinessName);
    }

    [Theory]
    [InlineData("Ace #1")]
    [InlineData("\u041F\u043B\u0438\u0442\u043A\u0430")] // Cyrillic
    [InlineData("-")]
    [InlineData("Jos\u00E9 Tile")] // an accented letter: Latin letters are A-Z only
    [InlineData("Jose\u0301 Tile")] // the same, with the accent typed apart from its letter
    public void A_business_name_that_is_not_allowed_throws_and_changes_nothing(string businessName)
    {
        var provider = NewProvider();

        Assert.Throws<ArgumentException>(() => provider.CompleteOnboarding(businessName, "5552345678"));
        Assert.Throws<ArgumentException>(() => provider.UpdateProfile(businessName, ["5552345678"], null, null));

        Assert.Null(provider.BusinessName);
        Assert.Equal(0, provider.Version);
    }

    [Theory]
    [InlineData("Apt @4")]
    [InlineData("5 Calle Pe\u00F1a")]
    [InlineData("12 Caf\u00E9 St")]
    [InlineData("a@b")]
    public void UpdateProfile_with_a_character_that_is_not_allowed_throws_and_changes_nothing(string address)
    {
        var provider = NewProvider();
        provider.UpdateProfile("Ace", ["5552345678"], "12 Main St", null);

        Assert.Throws<ArgumentException>(() => provider.UpdateProfile("Other", ["5553456789"], address, null));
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

        Assert.Throws<ArgumentException>(() => provider.UpdateProfile("Ace", [], null, null));
        Assert.Equal(["5552345678"], Numbers(provider));
        Assert.Equal(1, provider.Version);
    }

    [Fact]
    public void UpdateProfile_accepts_2_phones_and_refuses_3()
    {
        var provider = NewProvider();

        provider.UpdateProfile("Ace", ["5552345678", "5553456789"], null, null);

        Assert.Equal(2, CompanyProfileRules.MaxPhones);
        Assert.Equal(2, provider.Phones.Count);
        Assert.Throws<ArgumentException>(
            () => provider.UpdateProfile("Ace", ["5552345678", "5553456789", "5554567890"], null, null));
        Assert.Equal(["5552345678", "5553456789"], Numbers(provider));
        Assert.Equal(1, provider.Version);
    }

    [Fact]
    public void UpdateProfile_with_an_invalid_phone_throws_and_changes_nothing()
    {
        var provider = NewProvider();
        provider.CompleteOnboarding("Ace", "5552345678");

        Assert.Throws<ArgumentException>(() => provider.UpdateProfile("Other", ["5553456789", "123"], null, null));
        Assert.Equal("Ace", provider.BusinessName);
        Assert.Equal(["5552345678"], Numbers(provider));
        Assert.Equal(1, provider.Version);
    }

    [Fact]
    public void Every_change_raises_the_version_by_one()
    {
        var provider = NewProvider();

        provider.CompleteOnboarding("Ace", "5552345678");
        provider.UpdateProfile("Ace", ["5552345678"], null, null);
        provider.UpdateProfile("Ace", ["5552345678"], null, null);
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
        provider.UpdateProfile("Ace", ["5552345678"], "12 Main St", null);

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

    [Fact]
    public void A_new_Provider_has_no_tax()
    {
        var provider = NewProvider();

        Assert.Equal(TaxSettings.None, provider.TaxSettings);
        Assert.Null(provider.TaxSettings.Name);
        Assert.Equal(0m, provider.TaxSettings.Rate);
    }

    [Fact]
    public void UpdateTaxAndTimeZone_replaces_both_and_raises_the_version_by_1()
    {
        var provider = NewProvider();
        provider.UpdateProfile("Ace", ["5552345678"], "12 Main St", null);

        provider.UpdateTaxAndTimeZone(TaxSettings.Create("Sales tax", 8.875m), " America/Denver ");

        Assert.Equal("Sales tax", provider.TaxSettings.Name);
        Assert.Equal(8.875m, provider.TaxSettings.Rate);
        Assert.Equal("America/Denver", provider.TimeZoneId);
        Assert.Equal(2, provider.Version);
        Assert.Equal("Ace", provider.BusinessName);
        Assert.Equal("12 Main St", provider.Address);
    }

    [Fact]
    public void UpdateTaxAndTimeZone_stores_the_listed_zone_for_another_name_of_it()
    {
        var provider = NewProvider();

        provider.UpdateTaxAndTimeZone(TaxSettings.None, "America/Detroit");

        Assert.Equal("America/New_York", provider.TimeZoneId);
    }

    [Fact]
    public void UpdateTaxAndTimeZone_with_no_tax_clears_a_saved_tax()
    {
        var provider = NewProvider();
        provider.UpdateTaxAndTimeZone(TaxSettings.Create("Sales tax", 5m), TimeZoneId);

        provider.UpdateTaxAndTimeZone(TaxSettings.Create("Sales tax", 0m), TimeZoneId);

        Assert.Equal(TaxSettings.None, provider.TaxSettings);
        Assert.Equal(2, provider.Version);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData("Europe/Kyiv")]
    [InlineData("america/chicago")]
    public void UpdateTaxAndTimeZone_with_a_zone_that_matches_no_US_zone_throws_and_changes_nothing(string? timeZoneId)
    {
        var provider = NewProvider();

        Assert.Throws<ArgumentException>(() => provider.UpdateTaxAndTimeZone(TaxSettings.Create("Sales tax", 5m), timeZoneId!));

        Assert.Equal(TaxSettings.None, provider.TaxSettings);
        Assert.Equal(TimeZoneId, provider.TimeZoneId);
        Assert.Equal(0, provider.Version);
    }

    [Fact]
    public void UpdateTaxAndTimeZone_without_tax_settings_throws()
    {
        Assert.Throws<ArgumentNullException>(() => NewProvider().UpdateTaxAndTimeZone(null!, TimeZoneId));
    }

    [Fact]
    public void A_new_Provider_has_not_made_an_Estimate_yet()
    {
        Assert.Equal(0, NewProvider().LastEstimateNumber);
    }

    [Fact]
    public void TakeNextEstimateNumber_gives_E_0001_then_E_0002_and_raises_the_count_and_the_version_each_time()
    {
        var provider = NewProvider();

        var first = provider.TakeNextEstimateNumber();

        Assert.Equal("E-0001", first);
        Assert.Equal((1, 1), (provider.LastEstimateNumber, provider.Version));

        var second = provider.TakeNextEstimateNumber();

        Assert.Equal("E-0002", second);
        Assert.Equal((2, 2), (provider.LastEstimateNumber, provider.Version));
    }

    [Fact]
    public void TakeNextEstimateNumber_does_not_change_the_profile()
    {
        var provider = NewProvider();
        provider.CompleteOnboarding("Acme Plumbing", "5552345678");

        provider.TakeNextEstimateNumber();

        Assert.Equal("Acme Plumbing", provider.BusinessName);
        Assert.Equal(["5552345678"], Numbers(provider));
    }

    [Fact]
    public void TakeNextInvoiceNumber_gives_I_0001_then_I_0002_on_its_own_counter_and_raises_the_version_each_time()
    {
        var provider = NewProvider();
        provider.TakeNextEstimateNumber();

        Assert.Equal("I-0001", provider.TakeNextInvoiceNumber());
        Assert.Equal((1, 1, 2), (provider.LastInvoiceNumber, provider.LastEstimateNumber, provider.Version));
        Assert.Equal("I-0002", provider.TakeNextInvoiceNumber());
        Assert.Equal((2, 1, 3), (provider.LastInvoiceNumber, provider.LastEstimateNumber, provider.Version));
    }

    private static Provider NewProvider() => Provider.Create(UserId, UtcNow, TimeZoneId);

    private static string[] Numbers(Provider provider) => [.. provider.Phones.Select(phone => phone.Number)];
}