using ServiceProvider.Domain.Customers;
using ServiceProvider.Domain.Jobs;

namespace ServiceProvider.Application.Jobs;

/// <summary>
/// Checks a new Job before anything is loaded and returns every field error at once (Design Note 3.1-T1a/T1b), in the
/// order of the request body: <c>customerId</c>, <c>address</c>, <c>description</c>, <c>visits</c>, then each Visit's
/// <c>date</c>, <c>startTime</c>, <c>endTime</c> and <c>purpose</c> as <c>visits[i].date</c>. The rules themselves are in
/// <see cref="JobRules"/> and, for the address, <see cref="CustomerRules"/>. Each field gets at most one error. With
/// more than 5 Visits the Visits themselves are not checked.
/// </summary>
/// <remarks>Stub (3.1-T1a): <see cref="Validate"/> is implemented in 3.1-T1b.</remarks>
public static class JobValidator
{
    public const string CustomerIdField = "customerId";
    public const string AddressField = "address";
    public const string DescriptionField = "description";
    public const string VisitsField = "visits";
    public const string VisitDateField = "date";
    public const string VisitStartTimeField = "startTime";
    public const string VisitEndTimeField = "endTime";
    public const string VisitPurposeField = "purpose";

    public static IReadOnlyList<JobError> Validate(JobInput job) => throw new NotImplementedException();
}