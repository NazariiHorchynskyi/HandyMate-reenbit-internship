using ServiceProvider.Application.Providers;

namespace ServiceProvider.Application.Tests.Providers;

public sealed class CompanyProfileValidatorTests
{
    private const string ValidPhone = "(555) 234-5678";

    [Theory]
    [InlineData("Ace", ValidPhone)]
    [InlineData("  Ace  ", " +1 555 234 5678 ")]
    public void Onboarding_with_a_name_and_a_valid_phone_has_no_errors(string businessName, string phone)
    {
        Assert.Empty(CompanyProfileValidator.ValidateOnboarding(businessName, phone));
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public void Onboarding_without_a_name_is_business_name_required(string? businessName)
    {
        var error = Assert.Single(CompanyProfileValidator.ValidateOnboarding(businessName, ValidPhone));

        Assert.Equal(new ProfileError(ProfileErrorCodes.BusinessNameRequired, "businessName"), error);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public void Onboarding_without_a_phone_is_phone_required(string? phone)
    {
        var error = Assert.Single(CompanyProfileValidator.ValidateOnboarding("Ace", phone));

        Assert.Equal(new ProfileError(ProfileErrorCodes.PhoneRequired, "phone"), error);
    }

    [Theory]
    [InlineData("123")]
    [InlineData("0552345678")]
    [InlineData("555-234-5678 ext 1")]
    public void Onboarding_with_an_invalid_phone_is_phone_invalid(string phone)
    {
        var error = Assert.Single(CompanyProfileValidator.ValidateOnboarding("Ace", phone));

        Assert.Equal(new ProfileError(ProfileErrorCodes.PhoneInvalid, "phone"), error);
    }

    [Fact]
    public void Onboarding_with_nothing_returns_both_required_errors()
    {
        var errors = CompanyProfileValidator.ValidateOnboarding(null, "");

        Assert.Equal(
            [
                new ProfileError(ProfileErrorCodes.BusinessNameRequired, "businessName"),
                new ProfileError(ProfileErrorCodes.PhoneRequired, "phone"),
            ],
            errors);
    }

    [Fact]
    public void Onboarding_returns_every_error_at_once()
    {
        var errors = CompanyProfileValidator.ValidateOnboarding(new string('a', 31), null);

        Assert.Equal(
            [new ProfileError(ProfileErrorCodes.TooLong, "businessName"), new ProfileError(ProfileErrorCodes.PhoneRequired, "phone")],
            errors);
    }

    [Fact]
    public void Business_name_is_measured_after_trimming()
    {
        Assert.Empty(CompanyProfileValidator.ValidateOnboarding($"  {new string('a', 30)}  ", ValidPhone));
        Assert.Equal(
            [new ProfileError(ProfileErrorCodes.TooLong, "businessName")],
            CompanyProfileValidator.ValidateOnboarding(new string('a', 31), ValidPhone));
    }

    // The same examples as in the client's onboarding-validators.spec.ts.
    [Theory]
    [InlineData("Ace Plumbing")]
    [InlineData("3M Property")]
    [InlineData("Joe\u2019s Plumbing")] // a curly apostrophe from a phone keyboard
    [InlineData("\"Oak\" Rentals (North) / B&B!")]
    [InlineData("A-1, Inc.")]
    [InlineData("Ace \u2014 Plumbing")] // a long dash: a phone keyboard makes it of "--"
    [InlineData("Ace \u2013 Plumbing")]
    public void Business_name_with_Latin_letters_digits_and_the_name_signs_is_valid(string businessName)
    {
        Assert.Empty(CompanyProfileValidator.ValidateOnboarding(businessName, ValidPhone));
        Assert.Empty(CompanyProfileValidator.ValidateUpdate(businessName, [ValidPhone], null, null));
    }

    [Theory]
    [InlineData("\u041F\u043B\u0438\u0442\u043A\u0430")] // Cyrillic
    [InlineData("Ace \u0410")] // a Cyrillic letter that looks like a Latin A
    [InlineData("Ace #1")]
    [InlineData("Ace @ Home")]
    [InlineData("Ace: Home")]
    [InlineData("Ace; Home")]
    [InlineData("Ace \U0001F642")] // an emoji
    [InlineData("3\u00D74")] // a multiplication sign
    [InlineData("Jose\u0301's Tile")] // an accented letter, even typed apart from its letter: Latin letters are A-Z only
    [InlineData("Pe\u00F1a & S\u00F8n")]
    [InlineData("-")] // no letter or digit at all
    public void Business_name_with_another_character_or_without_a_letter_or_digit_is_invalid(string businessName)
    {
        var expected = new ProfileError("profile.business_name_invalid", "businessName");

        Assert.Equal([expected], CompanyProfileValidator.ValidateOnboarding(businessName, ValidPhone));
        Assert.Equal([expected], CompanyProfileValidator.ValidateUpdate(businessName, [ValidPhone], null, null));
    }

    [Fact]
    public void Business_name_that_is_too_long_and_has_a_wrong_character_gets_both_errors()
    {
        Assert.Equal(
            [
                new ProfileError(ProfileErrorCodes.TooLong, "businessName"),
                new ProfileError("profile.business_name_invalid", "businessName"),
            ],
            CompanyProfileValidator.ValidateOnboarding(new string('a', 30) + "#", ValidPhone));
    }

    [Fact]
    public void Update_with_a_full_valid_profile_has_no_errors()
    {
        var errors = CompanyProfileValidator.ValidateUpdate("Ace", [ValidPhone, "555.345.6789"], "  12  Main St, Apt 4 ", null);

        Assert.Empty(errors);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData("\t\r\n")]
    public void Update_without_an_address_has_no_errors(string? address)
    {
        Assert.Empty(CompanyProfileValidator.ValidateUpdate("Ace", [ValidPhone], address, null));
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public void Update_without_a_name_is_business_name_required(string? businessName)
    {
        Assert.Equal(
            [new ProfileError(ProfileErrorCodes.BusinessNameRequired, "businessName")],
            CompanyProfileValidator.ValidateUpdate(businessName, [ValidPhone], null, null));
    }

    [Fact]
    public void Update_with_a_name_over_the_limit_is_too_long()
    {
        Assert.Equal(
            [new ProfileError(ProfileErrorCodes.TooLong, "businessName")],
            CompanyProfileValidator.ValidateUpdate(new string('a', 31), [ValidPhone], null, null));
    }

    [Fact]
    public void Update_without_phones_is_phones_required()
    {
        Assert.Equal(
            [new ProfileError(ProfileErrorCodes.PhonesRequired, "phones")],
            CompanyProfileValidator.ValidateUpdate("Ace", [], null, null));
        Assert.Equal(
            [new ProfileError(ProfileErrorCodes.PhonesRequired, "phones")],
            CompanyProfileValidator.ValidateUpdate("Ace", null, null, null));
    }

    [Fact]
    public void Update_with_more_than_2_phones_is_too_many_phones()
    {
        string[] phones = [ValidPhone, "5553456789", "5554567890"];

        Assert.Equal(
            [new ProfileError(ProfileErrorCodes.TooManyPhones, "phones")],
            CompanyProfileValidator.ValidateUpdate("Ace", phones, null, null));
        Assert.Empty(CompanyProfileValidator.ValidateUpdate("Ace", phones[..2], null, null));
    }

    [Fact]
    public void Too_many_phones_does_not_check_each_entry()
    {
        var phones = Enumerable.Repeat("123", 3).ToArray();

        Assert.Equal(
            [new ProfileError(ProfileErrorCodes.TooManyPhones, "phones")],
            CompanyProfileValidator.ValidateUpdate("Ace", phones, null, null));
    }

    [Theory]
    [InlineData("123", "")]
    [InlineData("", null)]
    public void Update_names_each_invalid_phone_by_its_index(string? first, string? second)
    {
        var errors = CompanyProfileValidator.ValidateUpdate("Ace", [first, second], null, null);

        Assert.Equal(
            [
                new ProfileError(ProfileErrorCodes.PhoneInvalid, "phones[0]"),
                new ProfileError(ProfileErrorCodes.PhoneInvalid, "phones[1]"),
            ],
            errors);
    }

    [Fact]
    public void Update_measures_the_address_after_cleanup()
    {
        // 100 characters once the ends are trimmed and the runs of spaces collapsed.
        var atLimit = $"  {new string('a', 49)}    {new string('b', 50)}  ";
        var overLimit = new string('a', 101);

        Assert.Empty(CompanyProfileValidator.ValidateUpdate("Ace", [ValidPhone], atLimit, null));
        Assert.Equal(
            [new ProfileError(ProfileErrorCodes.TooLong, "address")],
            CompanyProfileValidator.ValidateUpdate("Ace", [ValidPhone], overLimit, null));
    }

    [Theory]
    [InlineData("12-B O'Brien St. (rear), Apt 4/5 & \"The Barn\"!")]
    [InlineData("12 O\u2019Brien St")] // curly quotes are cleaned up first
    [InlineData("\u201CThe Barn\u201D, 5 Elm Rd")]
    public void Update_accepts_an_address_of_allowed_characters(string address)
    {
        Assert.Empty(CompanyProfileValidator.ValidateUpdate("Ace", [ValidPhone], address, null));
    }

    [Theory]
    [InlineData("5 Calle Pe\u00F1a")]
    [InlineData("12 Caf\u00E9 St")]
    [InlineData("a@b")]
    [InlineData("50% off")]
    public void Update_with_a_character_that_is_not_allowed_is_address_invalid(string address)
    {
        Assert.Equal(
            [new ProfileError(ProfileErrorCodes.AddressInvalid, "address")],
            CompanyProfileValidator.ValidateUpdate("Ace", [ValidPhone], address, null));
    }

    [Fact]
    public void Update_with_an_address_that_is_too_long_and_has_a_wrong_character_gets_both_errors()
    {
        var address = new string('a', 100) + "@";

        Assert.Equal(
            [
                new ProfileError(ProfileErrorCodes.TooLong, "address"),
                new ProfileError(ProfileErrorCodes.AddressInvalid, "address"),
            ],
            CompanyProfileValidator.ValidateUpdate("Ace", [ValidPhone], address, null));
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData("a@b.com")]
    [InlineData("  Name.Last+tag@Example.COM ")]
    public void Update_accepts_no_email_or_a_valid_one(string? email)
    {
        Assert.Empty(CompanyProfileValidator.ValidateUpdate("Ace", [ValidPhone], null, email));
    }

    [Theory]
    [InlineData("abc")]
    [InlineData("a b@c.com")]
    [InlineData("Name <a@b.com>")]
    [InlineData("a@")]
    public void Update_with_a_bad_email_format_is_email_invalid(string email)
    {
        Assert.Equal(
            [new ProfileError(ProfileErrorCodes.EmailInvalid, "email")],
            CompanyProfileValidator.ValidateUpdate("Ace", [ValidPhone], null, email));
    }

    [Fact]
    public void Update_measures_the_email_after_trimming_and_over_254_is_too_long()
    {
        var atLimit = $"  {new string('a', 254 - "@example.com".Length)}@example.com  ";
        var overLimit = new string('a', 255 - "@example.com".Length) + "@example.com";

        Assert.Empty(CompanyProfileValidator.ValidateUpdate("Ace", [ValidPhone], null, atLimit));
        Assert.Equal(
            [new ProfileError(ProfileErrorCodes.TooLong, "email")],
            CompanyProfileValidator.ValidateUpdate("Ace", [ValidPhone], null, overLimit));
    }

    [Fact]
    public void Update_returns_the_email_error_together_with_the_other_field_errors()
    {
        var errors = CompanyProfileValidator.ValidateUpdate("", [ValidPhone], null, "abc");

        Assert.Equal(
            [
                new ProfileError(ProfileErrorCodes.BusinessNameRequired, "businessName"),
                new ProfileError(ProfileErrorCodes.EmailInvalid, "email"),
            ],
            errors);
    }

    [Fact]
    public void Update_returns_every_error_at_once()
    {
        // The matrix row "Edit, field errors": name empty, phones[1] "123", address 101 characters containing @.
        var address = "@" + new string('a', 100);

        var errors = CompanyProfileValidator.ValidateUpdate("", [ValidPhone, "123"], address, null);

        Assert.Equal(
            [
                new ProfileError(ProfileErrorCodes.BusinessNameRequired, "businessName"),
                new ProfileError(ProfileErrorCodes.PhoneInvalid, "phones[1]"),
                new ProfileError(ProfileErrorCodes.TooLong, "address"),
                new ProfileError(ProfileErrorCodes.AddressInvalid, "address"),
            ],
            errors);
    }
}