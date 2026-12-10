using ServiceProvider.Domain.Estimates;

namespace ServiceProvider.Application.Estimates;

/// <summary>
/// Turns an Estimate rule an edit, a delete or a revise (Design Note 4.11-T1) broke (<see cref="EstimateRuleException"/>) into its error code on
/// <see cref="IdField"/> (Story 4.4, Design Note 4.4-T1): the Estimate's state, which the client can't fix in the form.
/// </summary>
internal static class EstimateRuleErrors
{
    /// <summary>The Estimate named in the route of an edit or a delete.</summary>
    public const string IdField = "id";

    public static EstimateError From(EstimateRule rule) => rule switch
    {
        EstimateRule.NotDraft => new EstimateError(EstimateErrorCodes.NotDraft, IdField),
        EstimateRule.NotRevisable => new EstimateError(EstimateErrorCodes.NotRevisable, IdField),
        EstimateRule.Invoiced => new EstimateError(EstimateErrorCodes.Invoiced, IdField),
        _ => throw new InvalidOperationException($"Unknown {nameof(EstimateRule)}: {rule}."),
    };
}