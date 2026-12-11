
using ServiceProvider.Application.Invoices;
using ServiceProvider.Application.Invoices.PublicInvoices;
using ServiceProvider.Domain.Invoices;
using ServiceProvider.Domain.Jobs;

namespace ServiceProvider.Infrastructure.Persistence;

// A stub until the payment is implemented: the context is not read yet.
#pragma warning disable CS9113
/// <summary>
/// The Invoice's writer without a signed-in Provider (Story 5.9, Design Note 5.9-T1, decision 12), the twin of
/// <see cref="PublicEstimateRepository"/>: finds the Invoice by its exact link token, ignoring the isolation filter, then makes the
/// context act as that Invoice's Provider (<see cref="AppDbContext.ActAsProvider"/>), so the isolation guard checks the save of the
/// payment, the Job and the event. The Job is read through the filter as that Provider.
/// </summary>
internal sealed class PublicInvoiceRepository(AppDbContext dbContext) : IPublicInvoiceRepository
{
    public Task<PublicInvoiceTarget?> FindByTokenAsync(string token, CancellationToken cancellationToken) =>
        throw new NotImplementedException();

    public Task<Job?> FindJobAsync(Invoice invoice, CancellationToken cancellationToken) =>
        throw new NotImplementedException();

    public void AddEvent(InvoiceEvent invoiceEvent) => throw new NotImplementedException();

    public Task<InvoiceSaveResult> SaveChangesAsync(CancellationToken cancellationToken) =>
        throw new NotImplementedException();
}