using ServiceProvider.Application.Estimates;
using ServiceProvider.Application.Estimates.PublicEstimates;
using ServiceProvider.Domain.Estimates;

namespace ServiceProvider.Infrastructure.Persistence;

/// <summary>
/// The one writer without a signed-in Provider (Story 4.8, Design Note 4.8-T1, decision 1): finds the Estimate by its exact link
/// token, ignoring the isolation filter, then makes the context act as that Estimate's Provider
/// (<see cref="AppDbContext.ActAsProvider"/>), so the isolation guard checks the save of the answer and its event.
/// </summary>
internal sealed class PublicEstimateRepository(AppDbContext dbContext) : IPublicEstimateRepository
{
    // Stub (4.8-T1, commit A): built in commit B.
    public Task<PublicEstimateTarget?> FindByTokenAsync(string token, CancellationToken cancellationToken)
    {
        _ = (dbContext, token, cancellationToken);
        throw new NotImplementedException();
    }

    // Stub (4.8-T1, commit A): built in commit B.
    public void AddEvent(EstimateEvent estimateEvent) => _ = estimateEvent;

    // Stub (4.8-T1, commit A): built in commit B.
    public Task<EstimateSaveResult> SaveChangesAsync(CancellationToken cancellationToken) => Task.FromResult(EstimateSaveResult.Saved);
}