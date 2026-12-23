namespace ServiceProvider.Api.Dto;

/// <summary>Body of <c>POST /api/jobs/{jobId}/estimates</c>: the Line items of a new Draft Estimate. No Customer data, address, number, date or status is sent: the Estimate shows the current details of its Job and Customer, and the server numbers it.</summary>
/// <param name="Items">1 to 20 Line items, in the order to show them. A missing or empty list is <c>estimate.items_required</c> and more than 20 is <c>estimate.too_many_items</c>, both on <c>items</c> without item field errors.</param>
/// <remarks>Nullable on purpose: a missing value is a field error from the handler, not a generic <c>validation.failed</c> from model binding.</remarks>
public sealed record CreateEstimateRequest(IReadOnlyList<LineItemRequest?>? Items);