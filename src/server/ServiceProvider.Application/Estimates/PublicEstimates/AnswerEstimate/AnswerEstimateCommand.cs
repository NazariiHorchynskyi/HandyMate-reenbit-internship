namespace ServiceProvider.Application.Estimates.PublicEstimates.AnswerEstimate;

/// <summary>The Customer's answer from the link (Stories 4.8 and 4.9, Design Note 4.8-T1).</summary>
/// <param name="Token">The token from the link, as sent: it is never logged.</param>
/// <param name="Answer">Approve or Reject.</param>
/// <param name="Version">The <see cref="Domain.Estimates.Estimate.Version"/> the Customer's page read.</param>
/// <param name="Comment">The comment of a rejection, as typed; ignored for an approval.</param>
public sealed record AnswerEstimateCommand(string Token, EstimateAnswer Answer, int Version, string? Comment = null);

/// <summary>What the Customer answers.</summary>
public enum EstimateAnswer
{
    Approve,
    Reject,
}