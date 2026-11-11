using ServiceProvider.Application.Providers;

namespace ServiceProvider.Application.Tests.Providers;

public sealed class CompanyProfileValidatorTests
{
    private const string ValidPhone = "(555) 234-5678";

    [Theory]
    [InlineData("Ace", ValidPhone)]
    [InlineData(null, ValidPhone)]
    [InlineData("   ", "5552345678")]
    [InlineData("  Ace  ", " +1 555 234 5678 ")]
    public void Onboarding_with_a_valid_phone_and_an_optional_name_has_no_errors(string? businessName, string phone)
    {
        Assert.Empty(CompanyProfileValidator.ValidateOnboarding(businessName, phone));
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

    [Fact]
    public void Update_with_a_full_valid_profile_has_no_errors()
    {
        var errors = CompanyProfileValidator.ValidateUpdate(
            "Ace",
            [ValidPhone, "555.345.6789"],
            new ProfileAddressInput("12 Main St", "Apt 4", "Austin", "TX", "78701-1234"));

        Assert.Empty(errors);
    }

    [Theory]
    [InlineData(null, null, "Austin", null, null)]
    [InlineData(null, null, null, null, null)]
    [InlineData("", " ", "", "", "")]
    [InlineData(null, null, null, "DC", null)]
    [InlineData(null, null, null, null, "12345")]
    public void Update_accepts_any_subset_of_address_parts(string? street, string? apartment, string? city, string? state, string? zip)
    {
        var errors = CompanyProfileValidator.ValidateUpdate("Ace", [ValidPhone], new ProfileAddressInput(street, apartment, city, state, zip));

        Assert.Empty(errors);
    }

    [Fact]
    public void Update_without_an_address_has_no_errors()
    {
        Assert.Empty(CompanyProfileValidator.ValidateUpdate("Ace", [ValidPhone], null));
    }

    [Fact]
    public void Update_without_phones_is_phones_required()
    {
        Assert.Equal(
            [new ProfileError(ProfileErrorCodes.PhonesRequired, "phones")],
            CompanyProfileValidator.ValidateUpdate("Ace", [], null));
        Assert.Equal(
            [new ProfileError(ProfileErrorCodes.PhonesRequired, "phones")],
            CompanyProfileValidator.ValidateUpdate("Ace", null, null));
    }

    [Fact]
    public void Update_with_more_than_5_phones_is_too_many_phones()
    {
        var phones = Enumerable.Range(0, 6).Select(i => $"55523456{i:D2}").ToArray();

        Assert.Equal(
            [new ProfileError(ProfileErrorCodes.TooManyPhones, "phones")],
            CompanyProfileValidator.ValidateUpdate("Ace", phones, null));
        Assert.Empty(CompanyProfileValidator.ValidateUpdate("Ace", phones[..5], null));
    }

    [Fact]
    public void Too_many_phones_does_not_check_each_entry()
    {
        var phones = Enumerable.Repeat("123", 1000).ToArray();

        Assert.Equal(
            [new ProfileError(ProfileErrorCodes.TooManyPhones, "phones")],
            CompanyProfileValidator.ValidateUpdate("Ace", phones, null));
    }

    [Fact]
    public void Update_names_each_invalid_phone_by_its_index()
    {
        var errors = CompanyProfileValidator.ValidateUpdate("Ace", [ValidPhone, "123", "", null], null);

        Assert.Equal(
            [
                new ProfileError(ProfileErrorCodes.PhoneInvalid, "phones[1]"),
                new ProfileError(ProfileErrorCodes.PhoneInvalid, "phones[2]"),
                new ProfileError(ProfileErrorCodes.PhoneInvalid, "phones[3]"),
            ],
            errors);
    }

    [Fact]
    public void Update_measures_the_whole_address_after_trimming()
    {
        // 100 trimmed characters: 80 + 5 + 8 + 2 + 5.
        var atLimit = new ProfileAddressInput($" {new string('s', 80)} ", "Apt 4", "Hartford", "CT", "06103");
        var overLimit = atLimit with { Street = new string('s', 81) };

        Assert.Empty(CompanyProfileValidator.ValidateUpdate("Ace", [ValidPhone], atLimit));
        Assert.Equal(
            [new ProfileError(ProfileErrorCodes.TooLong, "address")],
            CompanyProfileValidator.ValidateUpdate("Ace", [ValidPhone], overLimit));
    }

    [Theory]
    [InlineData("XX")]
    [InlineData("PR")]
    [InlineData("Texas")]
    public void Update_with_an_unknown_state_is_state_invalid(string state)
    {
        Assert.Equal(
            [new ProfileError(ProfileErrorCodes.StateInvalid, "address.state")],
            CompanyProfileValidator.ValidateUpdate("Ace", [ValidPhone], new ProfileAddressInput(null, null, null, state, null)));
    }

    [Theory]
    [InlineData("1234")]
    [InlineData("12345-678")]
    [InlineData("ABCDE")]
    public void Update_with_a_wrong_zip_is_zip_invalid(string zip)
    {
        Assert.Equal(
            [new ProfileError(ProfileErrorCodes.ZipInvalid, "address.zip")],
            CompanyProfileValidator.ValidateUpdate("Ace", [ValidPhone], new ProfileAddressInput(null, null, null, null, zip)));
    }

    [Fact]
    public void Update_returns_every_error_at_once()
    {
        // The matrix row "Edit, field errors": name 31, phones[1] "123", state "XX", zip "1234", address sum 101.
        var address = new ProfileAddressInput(new string('s', 89), null, "Austin", "XX", "1234");

        var errors = CompanyProfileValidator.ValidateUpdate(new string('a', 31), [ValidPhone, "123"], address);

        Assert.Equal(
            [
                new ProfileError(ProfileErrorCodes.TooLong, "businessName"),
                new ProfileError(ProfileErrorCodes.PhoneInvalid, "phones[1]"),
                new ProfileError(ProfileErrorCodes.TooLong, "address"),
                new ProfileError(ProfileErrorCodes.StateInvalid, "address.state"),
                new ProfileError(ProfileErrorCodes.ZipInvalid, "address.zip"),
            ],
            errors);
    }
}