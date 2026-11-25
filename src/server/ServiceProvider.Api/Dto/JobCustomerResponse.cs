using ServiceProvider.Application.Jobs;

namespace ServiceProvider.Api.Dto;

/// <summary>The Customer of a Job: contact details only, never the private notes.</summary>
/// <param name="Id">The Customer id.</param>
/// <param name="Name">The Customer's name.</param>
/// <param name="Email">The Customer's email.</param>
/// <param name="Phone">The Customer's first phone as 10 digits, e.g. <c>5552345678</c>; null when none. The client formats it.</param>
public sealed record JobCustomerResponse(Guid Id, string Name, string Email, string? Phone)
{
    public static JobCustomerResponse From(JobCustomer customer)
    {
        ArgumentNullException.ThrowIfNull(customer);

        return new JobCustomerResponse(customer.Id, customer.Name, customer.Email, customer.Phone);
    }
}