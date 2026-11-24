namespace ServiceProvider.Application.Jobs;

/// <summary>A new Job field error.</summary>
/// <param name="Code">A code from <see cref="JobErrorCodes"/>.</param>
/// <param name="Field">
/// The request field as the client sends it: <c>customerId</c>, <c>address</c>, <c>description</c>, <c>visits</c> or
/// <c>visits[i].date</c>, <c>visits[i].startTime</c>, <c>visits[i].endTime</c>, <c>visits[i].purpose</c>.
/// </param>
public sealed record JobError(string Code, string Field);