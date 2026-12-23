using ServiceProvider.Domain.Customers;
using ServiceProvider.Domain.Estimates;
using ServiceProvider.Domain.Invoices;
using ServiceProvider.Domain.Jobs;

namespace ServiceProvider.Infrastructure.Persistence;

/// <summary>
/// An Invoice with the four Job and Customer details it shows (BUG-054): the current ones while it is open (Pending, Rejected),
/// its own copy once closed (Paid, Canceled). Every read of an Invoice's details goes through <see cref="InvoiceDetailsQuery.WithDetails"/>.
/// </summary>
internal sealed class InvoiceWithDetails
{
    public required Invoice Invoice { get; init; }

    public required string JobTitle { get; init; }

    public string? Address { get; init; }

    public required string CustomerName { get; init; }

    public string? CustomerPhone { get; init; }

    /// <summary>The details as one value, for the change that keeps them.</summary>
    public DocumentDetails ToDetails() => new(JobTitle, Address, CustomerName, CustomerPhone);
}

/// <summary>The one rule of which details an Invoice shows (BUG-054, Option A1); <see cref="EstimateDetailsQuery"/> is its twin.</summary>
internal static class InvoiceDetailsQuery
{
    /// <summary>
    /// Joins the Job of each Invoice and that Job's Customer, both of the Invoice's own Provider: a caller that ignores the isolation filter
    /// still can't reach another Provider's row. The status decides which details to show, never a null check. Only the Customer's name and
    /// first phone are read, never the private notes. The caller chooses the filters and the tracking of the sources.
    /// </summary>
    public static IQueryable<InvoiceWithDetails> WithDetails(
        this IQueryable<Invoice> invoices,
        IQueryable<Job> jobs,
        IQueryable<Customer> customers) =>
        from invoice in invoices
        join job in jobs on new { Id = invoice.JobId, invoice.ProviderId } equals new { job.Id, job.ProviderId }
        join customer in customers on new { Id = job.CustomerId, job.ProviderId } equals new { customer.Id, customer.ProviderId }
        let isOpen = invoice.Status == InvoiceStatus.Pending || invoice.Status == InvoiceStatus.Rejected
        select new InvoiceWithDetails
        {
            Invoice = invoice,

            // A closed Invoice always has a title and a name (the Domain writes them with the status, the migration for older rows).
            JobTitle = isOpen ? job.Description : invoice.JobTitle!,
            Address = isOpen ? job.Address : invoice.Address,
            CustomerName = isOpen ? customer.Name : invoice.CustomerName!,
            CustomerPhone = isOpen
                ? customer.Phones.OrderBy(phone => phone.Position).Select(phone => phone.Number).FirstOrDefault()
                : invoice.CustomerPhone,
        };
}