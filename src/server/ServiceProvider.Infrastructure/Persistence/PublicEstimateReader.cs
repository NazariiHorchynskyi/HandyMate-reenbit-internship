using Microsoft.EntityFrameworkCore;

using ServiceProvider.Application.Estimates;
using ServiceProvider.Application.Estimates.PublicEstimates;
using ServiceProvider.Application.Providers;
using ServiceProvider.Application.Providers.GetProvider;
using ServiceProvider.Domain.CatalogItems;

namespace ServiceProvider.Infrastructure.Persistence;

/// <summary>
/// Reads an Estimate by the token of its link, for the Customer (Story 4.7, Design Note 4.7-T1). Nobody is signed in, so this is
/// the one place that ignores <see cref="AppDbContext.ProviderIsolationFilter"/> (on Estimates, Jobs and Providers). Every query
/// starts from the token and projects a small model, so no other Provider's data can come in. The token is compared with plain
/// equality: the column is <c>Latin1_General_BIN2</c>, so the match is exact and case-sensitive. The company block is read live,
/// with the logo link signed by the code of the Provider's own Estimate.
/// </summary>
internal sealed class PublicEstimateReader(AppDbContext dbContext, IFileStorage fileStorage) : IPublicEstimateReader
{
    public Task<PublicEstimateRecord?> FindAsync(string token, CancellationToken cancellationToken) =>
        throw new NotImplementedException($"{dbContext} {fileStorage} {token} {cancellationToken}");

    public Task<PublicEstimateState?> FindStateAsync(string token, CancellationToken cancellationToken) =>
        throw new NotImplementedException($"{dbContext} {fileStorage} {token} {cancellationToken}");
}