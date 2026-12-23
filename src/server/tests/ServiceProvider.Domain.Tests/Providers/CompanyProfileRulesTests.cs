using ServiceProvider.Domain.Providers;

namespace ServiceProvider.Domain.Tests.Providers;

public sealed class CompanyProfileRulesTests
{
    [Theory]
    [InlineData("5552345678", "5552345678")]
    [InlineData("(555) 234-5678", "5552345678")]
    [InlineData("555.234.5678", "5552345678")]
    [InlineData("555-234-5678", "5552345678")]
    [InlineData("+1 (555) 234-5678", "5552345678")]
    [InlineData("1 555 234 5678", "5552345678")]
    [InlineData("15552345678", "5552345678")]
    [InlineData("+15552345678", "5552345678")]
    [InlineData("2002000000", "2002000000")]
    [InlineData("9999999999", "9999999999")]
    public void TryNormalizePhone_keeps_the_10_digits(string input, string expected)
    {
        Assert.True(CompanyProfileRules.TryNormalizePhone(input, out var normalized));
        Assert.Equal(expected, normalized);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("123")]
    [InlineData("555234567")] // 9 digits
    [InlineData("55523456789")] // 11 digits, not starting with 1
    [InlineData("0552345678")] // the area code starts with 0
    [InlineData("1552345678")] // the leading 1 is removed, so 9 digits remain
    [InlineData("5550345678")] // the exchange starts with 0
    [InlineData("5551345678")] // the exchange starts with 1
    [InlineData("+2 555 234 5678")] // not +1
    [InlineData("+44 20 7946 0958")] // not a US number
    [InlineData("555-234-5678 ext 12")] // extensions are not accepted
    [InlineData("555/234/5678")]
    [InlineData("５５５２３４５６７８")] // full-width digits
    public void TryNormalizePhone_refuses_anything_else(string? input)
    {
        Assert.False(CompanyProfileRules.TryNormalizePhone(input, out var normalized));
        Assert.Null(normalized);
    }

    [Theory]
    [InlineData(null, null)]
    [InlineData("", null)]
    [InlineData("   ", null)]
    [InlineData("\t\r\n", null)]
    [InlineData("12 Main St", "12 Main St")]
    [InlineData("  12  Main St, Apt 4 ", "12 Main St, Apt 4")]
    [InlineData("12\tMain\r\nSt", "12 Main St")]
    [InlineData("12 \t \n Main St", "12 Main St")]
    [InlineData("12\u00A0Main St", "12 Main St")] // a non-breaking space is whitespace too
    [InlineData("12 O\u2019Brien St", "12 O'Brien St")]
    [InlineData("\u2018Ace\u2019 Yard", "'Ace' Yard")]
    [InlineData("\u201CThe Barn\u201D, 5 Elm Rd", "\"The Barn\", 5 Elm Rd")]
    public void CleanAddress_converts_curly_quotes_trims_and_collapses_whitespace(string? input, string? expected)
    {
        Assert.Equal(expected, CompanyProfileRules.CleanAddress(input));
    }

    [Theory]
    [InlineData("ABCDEFGHIJKLMNOPQRSTUVWXYZ")]
    [InlineData("abcdefghijklmnopqrstuvwxyz")]
    [InlineData("0123456789")]
    [InlineData("12 Main St")]
    [InlineData(".")]
    [InlineData(",")]
    [InlineData("'")]
    [InlineData("\"")]
    [InlineData("&")]
    [InlineData("/")]
    [InlineData("(")]
    [InlineData(")")]
    [InlineData("!")]
    [InlineData("-")]
    [InlineData("#")]
    [InlineData(":")]
    [InlineData(";")]
    [InlineData("12 Oak St, Apt #4; gate code: 1234")]
    [InlineData("12-B O'Brien St. (rear), Apt 4/5 & \"The Barn\"!")]
    public void IsValidAddressText_accepts_Latin_letters_digits_space_and_the_listed_signs(string address)
    {
        Assert.True(CompanyProfileRules.IsValidAddressText(address));
    }

    [Theory]
    [InlineData("5 Calle Pe\u00F1a")] // ñ
    [InlineData("12 Caf\u00E9 St")] // é
    [InlineData("\u0443\u043B. 5")] // Cyrillic
    [InlineData("12 O\u2019Brien St")] // a curly quote that was not cleaned up
    [InlineData("12\tMain St")] // whitespace other than the space that was not cleaned up
    [InlineData("\uFF11\uFF12 Main St")] // full-width digits
    [InlineData("a@b")]
    [InlineData("50%")]
    [InlineData("a_b")]
    [InlineData("a?b")]
    [InlineData("a+b")]
    [InlineData("a*b")]
    [InlineData("a$b")]
    [InlineData("a\\b")]
    [InlineData("<b>")]
    [InlineData("a\U0001F600")] // an emoji
    public void IsValidAddressText_refuses_any_other_character(string address)
    {
        Assert.False(CompanyProfileRules.IsValidAddressText(address));
    }

    [Theory]
    [InlineData(null, null)]
    [InlineData("", null)]
    [InlineData("   ", null)]
    [InlineData("  Ace  ", "Ace")]
    public void Clean_trims_and_turns_empty_into_null(string? input, string? expected)
    {
        Assert.Equal(expected, CompanyProfileRules.Clean(input));
    }
}