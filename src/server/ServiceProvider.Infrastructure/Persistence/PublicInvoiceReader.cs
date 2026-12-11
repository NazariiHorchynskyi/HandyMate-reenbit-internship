using ServiceProvider.Application.Invoices.PublicInvoices;
using ServiceProvider.Application.Providers;

namespace ServiceProvider.Infrastructure.Persistence;

/// <summary>
/// Reads an Invoice by the token of its link, for the Customer (Story 5.9, Design Note 5.9-T1), the twin of
/// <see cref="PublicEstimateReader"/>. Nobody is signed in, so this is a place that ignores
/// <see cref="AppDbContext.ProviderIsolationFilter"/> (on Invoices, Jobs and Providers). Every query starts from the token and
/// projects a small model, so no other Provider's data can come in. The token is compared with plain equality: the column is
/// <c>Latin1_General_BIN2</c>, so the match is exact and case-sensitive. The company block is read live, with the logo link signed.
/// </summary>
// Stub: the behaviour comes with the next commit.
#pragma warning disable CS9113 // Parameter is unread
internal sealed class PublicInvoiceReader(AppDbContext dbContext, IFileStorage fileStorage) : IPublicInvoiceReader
{
    public Task<PublicInvoiceRecord?> FindAsync(string token, CancellationToken cancellationToken) =>
        throw new NotImplementedException();

    public Task<PublicInvoiceState?> FindStateAsync(string token, CancellationToken cancellationToken) =>
        throw new NotImplementedException();
}