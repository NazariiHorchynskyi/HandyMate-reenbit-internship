namespace ServiceProvider.Application.Jobs.DeleteVisit;

/// <param name="JobId">The Job the Visit belongs to; only the signed-in Provider's own Jobs are found.</param>
/// <param name="VisitId">The Visit to delete; it must be a Visit of this Job. No version: a Visit edited on another device can still be deleted.</param>
public sealed record DeleteVisitCommand(Guid JobId, Guid VisitId);