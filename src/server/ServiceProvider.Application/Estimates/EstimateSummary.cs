using ServiceProvider.Domain.Estimates;

namespace ServiceProvider.Application.Estimates;

/// <summary>The Estimate of a Job as <c>GET /api/jobs/{id}</c> shows it; the total is the stored subtotal plus tax (Design Note 4.3-T1); the version is what an edit or a delete of the Estimate sends (Design Note 4.4-T1).</summary>
public sealed record EstimateSummary(Guid Id, string Number, EstimateStatus Status, DateOnly CreatedOn, decimal Total, int Version);