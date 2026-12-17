namespace ServiceProvider.Application.Jobs;

/// <summary>A field error of a new Job, or of a Visit that is added, changed or deleted.</summary>
/// <param name="Code">A code from <see cref="JobErrorCodes"/>.</param>
/// <param name="Field">
/// The request field as the client sends it: <c>customerId</c>, <c>address</c>, <c>description</c>, <c>visits</c> or
/// <c>visits[i].date</c>, <c>visits[i].startTime</c>, <c>visits[i].endTime</c>, <c>visits[i].purpose</c>; for a Visit
/// that is added, changed or deleted, <c>date</c>, <c>startTime</c>, <c>endTime</c>, <c>purpose</c>, <c>visits</c> or
/// <c>visitId</c>; for a Job status change, <c>id</c>; for a Visit change refused because the Job is locked, <c>jobId</c>;
/// for a Job edit, <c>description</c> or <c>address</c>, and <c>id</c> for a refused edit or delete; for an added Expense,
/// <c>name</c>, <c>amount</c> or <c>expenses</c>.
/// </param>
public sealed record JobError(string Code, string Field);