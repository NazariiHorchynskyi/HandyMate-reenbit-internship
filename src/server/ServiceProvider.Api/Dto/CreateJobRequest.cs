namespace ServiceProvider.Api.Dto;

/// <summary>Body of <c>POST /api/jobs</c>: a new Job with its Visits. The Customer, the description and 1 to 5 Visits are required.</summary>
/// <param name="CustomerId">One of the signed-in Provider's Customers, archived ones included; any other id returns <c>job.customer_not_found</c> on this field.</param>
/// <param name="Address">Where the work is done; optional. The Customer Address rules: cleaned up first, up to 250 characters, made of letters (accents included), digits, the space, the ampersand and <c>. , ' " / ( ) ! - # : ;</c>. Saved as a copy: editing the Customer's Address later does not change it.</param>
/// <param name="Description">A short description; required, trimmed, one line, up to 100 characters, any other characters allowed.</param>
/// <param name="Visits">1 to 5 Visits, in any order; the answer sorts them by date, then start time, then the order they were entered in.</param>
/// <remarks>Nullable on purpose: a missing value is a field error from the handler, not a generic <c>validation.failed</c> from model binding.</remarks>
public sealed record CreateJobRequest(
    Guid? CustomerId,
    string? Address,
    string? Description,
    IReadOnlyList<CreateVisitRequest?>? Visits);