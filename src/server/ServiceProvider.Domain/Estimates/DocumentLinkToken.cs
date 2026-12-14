using System.Buffers.Text;
using System.Security.Cryptography;

namespace ServiceProvider.Domain.Estimates;

/// <summary>
/// The secret part of an Estimate's or an Invoice's link (Story 4.6, Design Note 4.6-T1, decision 1): 16 random bytes (128 bits) in Base64Url
/// without padding, so exactly <see cref="Length"/> characters of <c>A-Z a-z 0-9 - _</c>. It can't be guessed and is never logged.
/// </summary>
public static class DocumentLinkToken
{
    /// <summary>The random bytes of a token.</summary>
    public const int Bytes = 16;

    /// <summary>The characters of a token: 16 bytes in Base64Url without padding.</summary>
    public const int Length = 22;

    /// <summary>A new random token.</summary>
    public static string New() => Base64Url.EncodeToString(RandomNumberGenerator.GetBytes(Bytes));

    /// <summary>True when <paramref name="token"/> has the shape of a token: exactly <see cref="Length"/> characters of <c>A-Z a-z 0-9 - _</c>. Checked character by character: a regex <c>$</c> also accepts a trailing line feed.</summary>
    public static bool IsWellFormed(string? token) =>
        token is { Length: Length } && token.All(character => char.IsAsciiLetterOrDigit(character) || character is '-' or '_');
}