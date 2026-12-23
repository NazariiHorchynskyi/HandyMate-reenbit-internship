using ServiceProvider.Domain.Customers;
using ServiceProvider.Domain.Jobs;

namespace ServiceProvider.Domain.Estimates;

/// <summary>
/// The four Job and Customer details an Estimate or an Invoice shows (BUG-054). An open document (a Draft or NotApproved Estimate,
/// a Pending or Rejected Invoice) shows the current ones and stores none; a closed one keeps this copy, taken when it was approved,
/// paid or canceled and saved together with that status.
/// </summary>
/// <param name="JobTitle">The Job's description.</param>
/// <param name="Address">The Job's address; null when none.</param>
/// <param name="CustomerName">The Customer's name.</param>
/// <param name="CustomerPhone">The Customer's first phone by <see cref="Customers.CustomerPhone.Position"/> (10 digits); null when the Customer has none.</param>
public sealed record DocumentDetails(string JobTitle, string? Address, string CustomerName, string? CustomerPhone)
{
    /// <summary>The details as <paramref name="job"/> and its <paramref name="customer"/> read now.</summary>
    /// <exception cref="ArgumentException">The Customer is not the Job's, or is another Provider's.</exception>
    public static DocumentDetails Of(Job job, Customer customer)
    {
        ArgumentNullException.ThrowIfNull(job);
        ArgumentNullException.ThrowIfNull(customer);

        if (job.CustomerId != customer.Id || job.ProviderId != customer.ProviderId)
        {
            throw new ArgumentException("The Customer must be the Job's, of the same Provider.", nameof(customer));
        }

        return new DocumentDetails(
            job.Description,
            job.Address,
            customer.Name,
            customer.Phones.Select(phone => phone.Number).FirstOrDefault());
    }

    // ToString() shows no value: all four are personal data, and an accidental log must not carry them.
    public override string ToString() => nameof(DocumentDetails);
}