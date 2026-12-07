namespace ServiceProvider.Application.Estimates.PublicEstimates;

public enum PublicEstimateOutcome
{
    Found,

    /// <summary>An unknown or badly shaped token, a deleted Estimate, or a Draft whose link does not work: one answer, 404.</summary>
    LinkExpired,

    /// <summary>The Estimate is Canceled, whatever its link time: 410.</summary>
    Canceled,
}

/// <summary>The answer of a public read: the outcome and, only when found, the value.</summary>
public sealed record PublicEstimateResult<T>(PublicEstimateOutcome Outcome, T? Value)
    where T : class;

/// <summary>Makes the answers of a public read.</summary>
public static class PublicEstimateResult
{
    public static PublicEstimateResult<T> LinkExpired<T>()
        where T : class => new(PublicEstimateOutcome.LinkExpired, null);

    public static PublicEstimateResult<T> Canceled<T>()
        where T : class => new(PublicEstimateOutcome.Canceled, null);

    public static PublicEstimateResult<T> Found<T>(T value)
        where T : class => new(PublicEstimateOutcome.Found, value);
}