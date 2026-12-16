namespace ServiceProvider.Domain.Estimates;

/// <summary>
/// The rules the Estimate and the Invoice share for the Customer's link and comment (Story 5.9, Design Note 5.9-T1, decision 3): how long a link works, when it works, and the comment's length and cleaning.
/// </summary>
public static class DocumentRules
{
    /// <summary>How long a link works after Generate link: 7 × 24 hours (Story 4.6, Design Note 4.6-T1; the BA's decision, 4 Dec 2026).</summary>
    public static readonly TimeSpan LinkLifetime = TimeSpan.FromDays(7);

    /// <summary>True while a link generated to work until <paramref name="expiresAt"/> still works at <paramref name="utcNow"/>: <c>utcNow &lt; expiresAt</c>; false with no expiry.</summary>
    public static bool IsLinkWorking(DateTimeOffset? expiresAt, DateTimeOffset utcNow) =>
        expiresAt is not null && utcNow < expiresAt.Value;

    /// <summary>The most characters of the Customer's comment with a rejection, after trimming (Story 4.9, Design Note 4.8-T1).</summary>
    public const int CommentMaxLength = 1000;

    /// <summary>The comment trimmed at both ends (line breaks inside are kept), or null when nothing is left.</summary>
    public static string? CleanComment(string? comment)
    {
        var trimmed = comment?.Trim();
        return string.IsNullOrEmpty(trimmed) ? null : trimmed;
    }
}