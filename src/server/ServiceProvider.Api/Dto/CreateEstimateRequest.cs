namespace ServiceProvider.Api.Dto;

/// <summary>Body of <c>POST /api/jobs/{jobId}/estimates</c>: the Line items of a new Draft Estimate. No Customer data, address, number, date or status is sent: the server copies the Customer and the Job address and numbers the Estimate.</summary>
/// <param name="Items">At least 1 Line item, in the order to show them (a missing or empty list is <c>estimate.items_required</c> on <c>items</c>); the upper limit comes with the item picker.</param>
/// <remarks>Nullable on purpose: a missing value is a field error from the handler, not a generic <c>validation.failed</c> from model binding.</remarks>
public sealed record CreateEstimateRequest(IReadOnlyList<CreateEstimateItemRequest?>? Items);