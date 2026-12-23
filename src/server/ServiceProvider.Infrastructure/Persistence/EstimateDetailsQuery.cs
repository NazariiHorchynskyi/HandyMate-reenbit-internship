using ServiceProvider.Domain.Customers;
using ServiceProvider.Domain.Estimates;
using ServiceProvider.Domain.Jobs;

namespace ServiceProvider.Infrastructure.Persistence;

/// <summary>
/// An Estimate with the four Job and Customer details it shows (BUG-054): the current ones while it is open (Draft, NotApproved),
/// its own copy once closed (Approved, Canceled). Every read of an Estimate's details goes through <see cref="EstimateDetailsQuery.WithDetails"/>.
/// </summary>
internal sealed class EstimateWithDetails
{
    public required Estimate Estimate { get; init; }

    public required string JobTitle { get; init; }

    public string? Address { get; init; }

    public required string CustomerName { get; init; }

    public string? CustomerPhone { get; init; }

    /// <summary>The details as one value, for the change that keeps them.</summary>
    public DocumentDetails ToDetails() => new(JobTitle, Address, CustomerName, CustomerPhone);
}

/// <summary>The one rule of which details an Estimate shows (BUG-054, Option A1); <see cref="InvoiceDetailsQuery"/> is its twin.</summary>
internal static class EstimateDetailsQuery
{
    /// <summary>
    /// Joins the Job of each Estimate and that Job's Customer, both of the Estimate's own Provider: a caller that ignores the isolation filter
    /// still can't reach another Provider's row. The status decides which details to show, never a null check. Only the Customer's name and
    /// first phone are read, never the private notes. The caller chooses the filters and the tracking of the sources.
    /// </summary>
    public static IQueryable<EstimateWithDetails> WithDetails(
        this IQueryable<Estimate> estimates,
        IQueryable<Job> jobs,
        IQueryable<Customer> customers) =>
        from estimate in estimates
        join job in jobs on new { Id = estimate.JobId, estimate.ProviderId } equals new { job.Id, job.ProviderId }
        join customer in customers on new { Id = job.CustomerId, job.ProviderId } equals new { customer.Id, customer.ProviderId }
        let isOpen = estimate.Status == EstimateStatus.Draft || estimate.Status == EstimateStatus.NotApproved
        select new EstimateWithDetails
        {
            Estimate = estimate,

            // A closed Estimate always has a title and a name (the Domain writes them with the status, the migration for older rows).
            JobTitle = isOpen ? job.Description : estimate.JobTitle!,
            Address = isOpen ? job.Address : estimate.Address,
            CustomerName = isOpen ? customer.Name : estimate.CustomerName!,
            CustomerPhone = isOpen
                ? customer.Phones.OrderBy(phone => phone.Position).Select(phone => phone.Number).FirstOrDefault()
                : estimate.CustomerPhone,
        };
}