namespace ServiceProvider.Application.Jobs.AddVisit;

/// <param name="JobId">The Job to add the Visit to; only the signed-in Provider's own Jobs are found.</param>
/// <param name="Visit">The new Visit as typed.</param>
public sealed record AddVisitCommand(Guid JobId, VisitCardInput Visit);