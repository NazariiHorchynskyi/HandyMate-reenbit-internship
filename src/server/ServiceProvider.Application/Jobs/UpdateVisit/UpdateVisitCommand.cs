namespace ServiceProvider.Application.Jobs.UpdateVisit;

/// <param name="JobId">The Job the Visit belongs to; only the signed-in Provider's own Jobs are found.</param>
/// <param name="VisitId">The Visit to change; it must be a Visit of this Job.</param>
/// <param name="Visit">The whole Visit as typed.</param>
/// <param name="Version">The <see cref="Domain.Jobs.Visit.Version"/> the client read.</param>
public sealed record UpdateVisitCommand(Guid JobId, Guid VisitId, VisitCardInput Visit, int Version);