using ServiceProvider.Domain.Customers;

namespace ServiceProvider.Domain.Tests.Customers;

public sealed class CustomerRulesTests
{
    [Theory]
    [InlineData(null, null)]
    [InlineData("", null)]
    [InlineData(" \t\r\n ", null)]
    [InlineData("  Mary-Jane   O’Brien ", "Mary-Jane O'Brien")] // a curly apostrophe from a phone keyboard
    [InlineData("José García", "José García")] // e + accent becomes one letter
    [InlineData("John\tSmith\nJr.", "John Smith Jr.")]
    public void CleanText_trims_collapses_whitespace_straightens_quotes_and_composes_accents(string? input, string? expected)
    {
        Assert.Equal(expected, CustomerRules.CleanText(input));
    }

    [Fact]
    public void CleanText_counts_an_accented_letter_once()
    {
        Assert.Equal(4, CustomerRules.CleanText("José")!.Length);
    }

    [Theory]
    [InlineData("Linda Carter")]
    [InlineData("Mary-Jane O'Brien")]
    [InlineData("José García")]
    [InlineData("John Smith Jr.")]
    [InlineData("François Müller-Łącka")]
    [InlineData("Олена")] // any letters, not only Latin
    [InlineData("A")]
    [InlineData("Dr. John Smith")]
    // The Business name characters (BA decision, Tanya, 16.11).
    [InlineData("Smith & Sons")]
    [InlineData("Oak Street Rentals, LLC")]
    [InlineData("3M Property")]
    [InlineData("3M")]
    [InlineData("\"Oak\" Rentals (North) / B&B!")]
    public void IsValidNameText_accepts_letters_digits_and_the_Business_name_signs(string name)
    {
        Assert.True(CustomerRules.IsValidNameText(name));
    }

    [Theory]
    [InlineData("John #2")]
    [InlineData("Smith: Sons")]
    [InlineData("Smith; Sons")]
    [InlineData("a@b")]
    [InlineData("name@example.com")]
    [InlineData("Linda \U0001F600")] // an emoji
    [InlineData("Linda_Carter")]
    [InlineData("Linda \u00B2")] // a superscript two: a digit, but not 0–9
    [InlineData("-")] // no letter or digit at all
    [InlineData("-.'")]
    [InlineData(". ' -")]
    public void IsValidNameText_refuses_other_characters_and_a_name_without_a_letter_or_digit(string name)
    {
        Assert.False(CustomerRules.IsValidNameText(name));
    }

    [Theory]
    [InlineData("12 Main St, Apt #4")]
    [InlineData("#4, 12 Main St")]
    [InlineData("1500 Calle Peña, San Antonio, TX 78201")]
    [InlineData("\"The Barn\" (back gate) & shed / 5 Elm Rd!")]
    [InlineData("Lake house")]
    [InlineData("12 Oak St, Apt 4; gate code: 1234")]
    public void IsValidAddressText_accepts_letters_digits_and_the_address_signs(string address)
    {
        Assert.True(CustomerRules.IsValidAddressText(address));
    }

    [Theory]
    [InlineData("12 Main St @ corner")]
    [InlineData("50% off street")]
    [InlineData("１２ Main St")] // full-width digits
    [InlineData("12 Main St \U0001F3E0")] // an emoji
    public void IsValidAddressText_refuses_other_characters(string address)
    {
        Assert.False(CustomerRules.IsValidAddressText(address));
    }

    [Theory]
    [InlineData("(555) 234-5678")]
    [InlineData("+1 555 234 5678")]
    [InlineData("  555.234.5678 ")]
    [InlineData("1 (555) 234-5678")]
    public void TryNormalizePhone_keeps_the_10_digits_like_the_Company_profile(string input)
    {
        Assert.True(CustomerRules.TryNormalizePhone(input, out var number));
        Assert.Equal("5552345678", number);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("  ")]
    [InlineData("555 234 567")]
    [InlineData("(055) 234-5678")]
    [InlineData("555-234-5678 ext 12")]
    public void TryNormalizePhone_refuses_anything_else(string? input)
    {
        Assert.False(CustomerRules.TryNormalizePhone(input, out var number));
        Assert.Null(number);
    }

    [Theory]
    [InlineData(null, null)]
    [InlineData("   \r\n ", null)]
    [InlineData("  Dog in yard,\r\nside gate  ", "Dog in yard,\r\nside gate")]
    public void CleanNotes_trims_the_ends_and_keeps_the_lines(string? input, string? expected)
    {
        Assert.Equal(expected, CustomerRules.CleanNotes(input));
    }
}