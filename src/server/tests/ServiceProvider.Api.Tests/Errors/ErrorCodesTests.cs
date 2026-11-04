using System.Text.RegularExpressions;

using ServiceProvider.Api.Errors;

namespace ServiceProvider.Api.Tests.Errors;

public sealed partial class ErrorCodesTests
{
    [Fact]
    public void Codes_are_unique_and_follow_area_dot_name_format()
    {
        var codes = ErrorCodes.All;

        Assert.NotEmpty(codes);
        Assert.Equal(codes.Count, codes.Distinct(StringComparer.Ordinal).Count());
        Assert.All(codes, code => Assert.Matches(CodeFormat(), code));
    }

    [Fact]
    public void All_lists_every_declared_code()
    {
        Assert.Contains(ErrorCodes.Unexpected, ErrorCodes.All);
        Assert.Contains(ErrorCodes.InvalidCredentials, ErrorCodes.All);
    }

    [GeneratedRegex(@"^[a-z]+\.[a-z_]+$")]
    private static partial Regex CodeFormat();
}