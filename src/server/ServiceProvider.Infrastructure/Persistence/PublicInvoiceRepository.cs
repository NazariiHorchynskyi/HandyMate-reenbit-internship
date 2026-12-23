using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

using ServiceProvider.Application.Invoices;
using ServiceProvider.Application.Invoices.PublicInvoices;
using ServiceProvider.Domain.Invoices;
using ServiceProvider.Domain.Notifications;
using ServiceProvider.Infrastructure.Persistence.Configurations;

namespace ServiceProvider.Infrastructure.Persistence;

/// <summary>
/// The Invoice's writer without a signed-in Provider (Story 5.9, Design Note 5.9-T1, decision 12), the twin of
/// <see cref="PublicEstimateRepository"/>: finds the Invoice by its exact link token, ignoring the isolation filter, then makes the
/// context act as that Invoice's Provider (<see cref="AppDbContext.ActAsProvider"/>), so the isolation guard checks the save of the
/// payment, the Job and the event. The Job is loaded by <c>IJobRepository.FindToCompleteAsync</c> after that, through the filter as that Provider.
/// </summary>
internal sealed class PublicInvoiceRepository(AppDbContext dbContext) : IPublicInvoiceRepository
{
    private const int ForeignKeyViolation = 547;

    public async Task<PublicInvoiceTarget?> FindByTokenAsync(string token, CancellationToken cancellationToken)
    {
        // Tracked, by the exact token (a binary collation: case-sensitive), with the Provider's time zone in the same query. No
        // AsNoTracking anywhere: in a join it would stop the tracking of the whole query; only the time zone is read from the Provider.
        var found = await (
            from shown in dbContext.Invoices.IgnoreQueryFilters([AppDbContext.ProviderIsolationFilter])

                // The details of its Job and Customer as scalars (BUG-054): no entity load and no extra round trip, and neither row
                // is written here.
                .WithDetails(
                    dbContext.Jobs.IgnoreQueryFilters([AppDbContext.ProviderIsolationFilter]),
                    dbContext.Customers.IgnoreQueryFilters([AppDbContext.ProviderIsolationFilter]))
            join provider in dbContext.Providers.IgnoreQueryFilters([AppDbContext.ProviderIsolationFilter])
                on shown.Invoice.ProviderId equals provider.Id
            where shown.Invoice.LinkToken == token
            select new { Shown = shown, provider.TimeZoneId })
            .SingleOrDefaultAsync(cancellationToken);

        if (found is null)
        {
            return null;
        }

        // From here on the filter and the save guard act as the Invoice's own Provider.
        dbContext.ActAsProvider(found.Shown.Invoice.ProviderId);
        return new PublicInvoiceTarget(found.Shown.Invoice, found.TimeZoneId, found.Shown.ToDetails());
    }

    // Forgets everything tracked, so the next find reads the rows as they are now, not the instances loaded before.
    public void Forget() => dbContext.ChangeTracker.Clear();

    public void AddEvent(InvoiceEvent invoiceEvent) => dbContext.InvoiceEvents.Add(invoiceEvent);

    public void AddNotification(Notification notification) => dbContext.Notifications.Add(notification);

    public async Task<InvoiceSaveResult> SaveChangesAsync(CancellationToken cancellationToken)
    {
        try
        {
            await dbContext.SaveChangesAsync(cancellationToken);
            return InvoiceSaveResult.Saved;
        }
        catch (DbUpdateConcurrencyException)
        {
            // An UPDATE matched no row: the Invoice's or the Job's Version changed after the load (another payment, an edit, a
            // Cancel won), or one of them was deleted. Forget everything tracked, so the next find reads the rows as they are now.
            dbContext.ChangeTracker.Clear();
            return InvoiceSaveResult.ChangedElsewhere;
        }
        catch (Exception exception) when ((exception is DbUpdateException failed && IsInvoiceGone(failed)) || SaveFailure.IsDeadlockVictim(exception))
        {
            // The Invoice was deleted after the lookup (SQL Server refuses the event's INSERT before EF sees the zero-row UPDATE), or
            // this save was chosen as a deadlock victim. Nothing was saved (one transaction); the next find reads the rows as they are now.
            dbContext.ChangeTracker.Clear();
            return InvoiceSaveResult.ChangedElsewhere;
        }
    }

    private static bool IsInvoiceGone(DbUpdateException exception) =>
        exception.InnerException is SqlException { Number: ForeignKeyViolation } sqlException
        && sqlException.Message.Contains(InvoiceEventConfiguration.InvoiceForeignKeyName, StringComparison.Ordinal);
}