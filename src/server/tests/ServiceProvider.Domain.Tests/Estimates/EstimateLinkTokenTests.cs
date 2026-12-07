using ServiceProvider.Domain.Estimates;

namespace ServiceProvider.Domain.Tests.Estimates;

/// <summary>The token of an Estimate's link (Design Note 4.6-T1, decision 1): 128 random bits, 22 URL-safe characters.</summary>
public sealed class EstimateLinkTokenTests
{
    [Fact]
    public void A_token_is_22_URL_safe_characters_from_128_random_bits()
    {
        var token = EstimateLinkToken.New();

        Assert.Matches("^[A-Za-z0-9_-]{22}$", token);
        Assert.Equal(EstimateLinkToken.Length, token.Length);
        Assert.Equal(128, EstimateLinkToken.Bytes * 8);
    }

    [Fact]
    public void A_new_token_is_well_formed() => Assert.True(EstimateLinkToken.IsWellFormed(EstimateLinkToken.New()));

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("short")]
    [InlineData("AbCdEfGhIjKlMnOpQrSt-")]
    [InlineData("AbCdEfGhIjKlMnOpQrSt-_A")]
    [InlineData("AbCdEfGhIjKlMnOpQrSt-+")]
    [InlineData("AbCdEfGhIjKlMnOpQrS\n")]
    [InlineData("AbCdEfGhIjKlMnOpQrSt-é")]
    public void A_token_of_the_wrong_length_or_with_another_character_is_not_well_formed(string? token) =>
        Assert.False(EstimateLinkToken.IsWellFormed(token));

    [Fact]
    public void A_thousand_tokens_are_all_different()
    {
        var tokens = Enumerable.Range(0, 1000).Select(_ => EstimateLinkToken.New()).ToHashSet(StringComparer.Ordinal);

        Assert.Equal(1000, tokens.Count);
    }
}