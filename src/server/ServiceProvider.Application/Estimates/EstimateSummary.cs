using ServiceProvider.Domain.Estimates;

namespace ServiceProvider.Application.Estimates;

/// <summary>The Estimate of a Job as <c>GET /api/jobs/{id}</c> shows it; the subtotal is the sum of unit price times quantity, without tax.</summary>
public sealed record EstimateSummary(Guid Id, string Number, EstimateStatus Status, DateOnly CreatedOn, decimal Subtotal);