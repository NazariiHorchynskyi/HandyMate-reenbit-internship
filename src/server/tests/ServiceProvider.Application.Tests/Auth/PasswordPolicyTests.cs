using ServiceProvider.Application.Auth;

namespace ServiceProvider.Application.Tests.Auth;

public sealed class PasswordPolicyTests
{
    [Theory]
    [InlineData("Passwor1")]    // exactly 8 characters
    [InlineData("Password1")]   // no special character: allowed (D2)
    [InlineData("PASSWORD1")]   // no lowercase letter: allowed (D2)
    [InlineData("Pass word1!")] // spaces and special characters are allowed
    public void IsSatisfiedBy_PasswordMeetingD2_ReturnsTrue(string password)
    {
        Assert.True(PasswordPolicy.IsSatisfiedBy(password));
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("Short1A")]     // 7 characters
    [InlineData("password1")]   // no capital letter
    [InlineData("Password")]    // no digit
    [InlineData("Ünïcödé1")]    // non-ASCII capitals do not count, as in Identity
    public void IsSatisfiedBy_PasswordBreakingD2_ReturnsFalse(string? password)
    {
        Assert.False(PasswordPolicy.IsSatisfiedBy(password));
    }

    [Fact]
    public void IsSatisfiedBy_PasswordLongerThanMax_ReturnsFalse()
    {
        var atMax = "A1" + new string('a', PasswordPolicy.MaxLength - 2);

        Assert.True(PasswordPolicy.IsSatisfiedBy(atMax));
        Assert.False(PasswordPolicy.IsSatisfiedBy(atMax + "a"));
    }
}