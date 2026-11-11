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
    [InlineData("TX")]
    [InlineData("DC")]
    [InlineData("AK")]
    [InlineData("WY")]
    public void IsValidState_accepts_the_50_states_and_DC(string state)
    {
        Assert.True(CompanyProfileRules.IsValidState(state));
    }

    [Theory]
    [InlineData("XX")]
    [InlineData("PR")] // territories are not included
    [InlineData("tx")]
    [InlineData("Texas")]
    [InlineData("T")]
    public void IsValidState_refuses_anything_else(string state)
    {
        Assert.False(CompanyProfileRules.IsValidState(state));
    }

    [Theory]
    [InlineData("12345", true)]
    [InlineData("12345-6789", true)]
    [InlineData("1234", false)]
    [InlineData("123456", false)]
    [InlineData("12345-678", false)]
    [InlineData("12345 6789", false)]
    [InlineData("123456789", false)]
    [InlineData("ABCDE", false)]
    public void IsValidZip_accepts_5_or_5_plus_4_digits(string zip, bool expected)
    {
        Assert.Equal(expected, CompanyProfileRules.IsValidZip(zip));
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