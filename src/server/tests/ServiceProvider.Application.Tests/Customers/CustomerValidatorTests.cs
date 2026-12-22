using ServiceProvider.Application.Customers;
using ServiceProvider.Domain.Customers;

namespace ServiceProvider.Application.Tests.Customers;

public sealed class CustomerValidatorTests
{
    [Fact]
    public void A_full_valid_card_has_no_errors()
    {
        var card = Card() with
        {
            Phones = ["(555) 234-5678", "+1 555 345 6789", "555.456.7890"],
            Addresses =
            [
                new("12 Main St, Apt #4", CustomerAddressLabel.Home, null),
                new("5 Lake Rd", CustomerAddressLabel.Other, "Lake house"),
                new("7 Oak Ave", CustomerAddressLabel.Rental, "ignored; any text"),
            ],
            OnSiteContactName = "Mike",
            OnSiteContactPhone = "555 567 8901",
            PrivateNotes = new string('n', 1000),
        };

        Assert.Empty(CustomerValidator.Validate(card));
    }

    [Fact]
    public void Only_a_name_and_an_email_are_required()
    {
        Assert.Empty(CustomerValidator.Validate(new CustomerCardInput("Linda", "l@example.com", null, null, " ", "", "  ")));
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public void No_name_is_name_required(string? name)
    {
        Assert.Equal([new CustomerError(CustomerErrorCodes.NameRequired, "name")], CustomerValidator.Validate(Card() with { Name = name }));
    }

    [Theory]
    [InlineData("John #2")]
    [InlineData("a@b")]
    [InlineData("-")]
    public void A_name_with_other_characters_is_name_invalid(string name)
    {
        Assert.Equal([new CustomerError(CustomerErrorCodes.NameInvalid, "name")], CustomerValidator.Validate(Card() with { Name = name }));
    }

    // BA decision (Tanya, 16.11): the Name and the On-site contact's name use the Business name characters.
    [Theory]
    [InlineData("Smith & Sons")]
    [InlineData("Oak Street Rentals, LLC")]
    [InlineData("3M Property")]
    [InlineData("José García")]
    [InlineData("Mary-Jane O'Brien")]
    [InlineData("Dr. John Smith")]
    public void A_business_or_personal_name_is_fine(string name)
    {
        Assert.Empty(CustomerValidator.Validate(Card() with { Name = name, OnSiteContactName = name }));
    }

    [Fact]
    public void A_name_of_101_characters_is_too_long_and_100_is_fine()
    {
        Assert.Empty(CustomerValidator.Validate(Card() with { Name = new string('a', 100) }));
        Assert.Equal(
            [new CustomerError(CustomerErrorCodes.TooLong, "name")],
            CustomerValidator.Validate(Card() with { Name = new string('a', 101) }));
    }

    [Theory]
    [InlineData(null)]
    [InlineData("  ")]
    public void No_email_is_email_required(string? email)
    {
        Assert.Equal([new CustomerError(CustomerErrorCodes.EmailRequired, "email")], CustomerValidator.Validate(Card() with { Email = email }));
    }

    [Theory]
    [InlineData("abc")]
    [InlineData("Linda <l@example.com>")]
    [InlineData("l @example.com")]
    public void A_wrong_email_is_email_invalid(string email)
    {
        Assert.Equal([new CustomerError(CustomerErrorCodes.EmailInvalid, "email")], CustomerValidator.Validate(Card() with { Email = email }));
    }

    [Fact]
    public void An_email_of_255_characters_is_too_long()
    {
        var email = new string('a', 243) + "@example.com"; // 255 characters

        Assert.Equal([new CustomerError(CustomerErrorCodes.TooLong, "email")], CustomerValidator.Validate(Card() with { Email = email }));
    }

    [Fact]
    public void Each_wrong_phone_gets_its_own_error()
    {
        var errors = CustomerValidator.Validate(Card() with { Phones = ["5552345678", "555 234", ""] });

        Assert.Equal(
            [
                new CustomerError(CustomerErrorCodes.PhoneInvalid, "phones[1]"),
                new CustomerError(CustomerErrorCodes.PhoneInvalid, "phones[2]"),
            ],
            errors);
    }

    [Fact]
    public void Four_phones_are_too_many_and_are_not_checked_one_by_one()
    {
        var errors = CustomerValidator.Validate(Card() with { Phones = ["x", "x", "x", "x"] });

        Assert.Equal([new CustomerError(CustomerErrorCodes.TooManyPhones, "phones")], errors);
    }

    [Fact]
    public void Four_Addresses_are_too_many()
    {
        var errors = CustomerValidator.Validate(Card() with { Addresses = [Home("1 A St"), Home("2 A St"), Home("3 A St"), Home("4 A St")] });

        Assert.Equal([new CustomerError(CustomerErrorCodes.TooManyAddresses, "addresses")], errors);
    }

    [Fact]
    public void Address_errors_name_the_entry_and_its_part()
    {
        var errors = CustomerValidator.Validate(Card() with
        {
            Addresses =
            [
                new(" ", null, null),
                new(new string('a', 251), CustomerAddressLabel.Other, "  "),
                new("12 Main St @ Apt 4", CustomerAddressLabel.Other, new string('a', 21)),
            ],
        });

        Assert.Equal(
            [
                new CustomerError(CustomerErrorCodes.AddressRequired, "addresses[0].text"),
                new CustomerError(CustomerErrorCodes.AddressLabelRequired, "addresses[0].label"),
                new CustomerError(CustomerErrorCodes.TooLong, "addresses[1].text"),
                new CustomerError(CustomerErrorCodes.OtherLabelRequired, "addresses[1].otherLabel"),
                new CustomerError(CustomerErrorCodes.AddressInvalid, "addresses[2].text"),
                new CustomerError(CustomerErrorCodes.TooLong, "addresses[2].otherLabel"),
            ],
            errors);
    }

    [Fact]
    public void A_null_Address_entry_or_an_unknown_label_number_is_reported_like_a_missing_one()
    {
        var errors = CustomerValidator.Validate(Card() with { Addresses = [null, new("12 Main St", (CustomerAddressLabel)42, null)] });

        Assert.Equal(
            [
                new CustomerError(CustomerErrorCodes.AddressRequired, "addresses[0].text"),
                new CustomerError(CustomerErrorCodes.AddressLabelRequired, "addresses[0].label"),
                new CustomerError(CustomerErrorCodes.AddressLabelRequired, "addresses[1].label"),
            ],
            errors);
    }

    [Fact]
    public void An_Address_of_250_characters_and_an_Other_label_of_20_are_fine()
    {
        var card = Card() with { Addresses = [new(new string('a', 250), CustomerAddressLabel.Other, new string('b', 20))] };

        Assert.Empty(CustomerValidator.Validate(card));
    }

    [Fact]
    public void The_On_site_contact_follows_the_Name_and_Phone_rules()
    {
        Assert.Equal(
            [
                new CustomerError(CustomerErrorCodes.NameInvalid, "onSiteContactName"),
                new CustomerError(CustomerErrorCodes.PhoneInvalid, "onSiteContactPhone"),
            ],
            CustomerValidator.Validate(Card() with { OnSiteContactName = "Mike #2", OnSiteContactPhone = "555 234" }));
        Assert.Equal(
            [new CustomerError(CustomerErrorCodes.TooLong, "onSiteContactName")],
            CustomerValidator.Validate(Card() with { OnSiteContactName = new string('a', 101) }));
    }

    [Fact]
    public void An_On_site_contact_with_only_a_name_or_only_a_phone_is_fine()
    {
        Assert.Empty(CustomerValidator.Validate(Card() with { OnSiteContactName = "Mike" }));
        Assert.Empty(CustomerValidator.Validate(Card() with { OnSiteContactPhone = "5552345678" }));
    }

    [Fact]
    public void Notes_over_1000_characters_are_notes_too_long_after_trimming()
    {
        Assert.Empty(CustomerValidator.Validate(Card() with { PrivateNotes = $"  {new string('n', 1000)}  " }));
        Assert.Equal(
            [new CustomerError(CustomerErrorCodes.NotesTooLong, "privateNotes")],
            CustomerValidator.Validate(Card() with { PrivateNotes = new string('n', 1001) }));
    }

    [Fact]
    public void Every_field_error_comes_at_once()
    {
        var errors = CustomerValidator.Validate(new CustomerCardInput(
            null, "abc", ["123"], [new("12 Main St", null, null)], "a@b", "1", new string('n', 1001)));

        Assert.Equal(
            ["name", "email", "phones[0]", "addresses[0].label", "onSiteContactName", "onSiteContactPhone", "privateNotes"],
            errors.Select(error => error.Field));
    }

    [Fact]
    public void ToString_shows_no_personal_data()
    {
        var card = Card() with
        {
            Phones = ["5552345678"],
            Addresses = [Home("12 Main St")],
            OnSiteContactName = "Mike",
            PrivateNotes = "Gate code 1234",
        };

        var text = card + " " + card.Addresses![0];

        Assert.Equal(
            "CustomerCardInput { Phones = 1, Addresses = 1 } CustomerAddressCardInput { Label = Home }",
            text);
    }

    private static CustomerCardInput Card() => new("Linda Carter", "linda@example.com", null, null, null, null, null);

    private static CustomerAddressCardInput Home(string text) => new(text, CustomerAddressLabel.Home, null);
}