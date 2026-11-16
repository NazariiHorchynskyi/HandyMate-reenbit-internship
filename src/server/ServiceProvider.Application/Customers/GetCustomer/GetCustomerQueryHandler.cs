namespace ServiceProvider.Application.Customers.GetCustomer;

/// <summary>
/// Reads one Customer card (Story 2.1, P-10). Another Provider's id finds nothing, exactly like an id that does not
/// exist: the isolation filter in Infrastructure limits every read to the current Provider.
/// </summary>
public sealed class GetCustomerQueryHandler(ICustomerReader reader)
{
    /// <returns>The card, or null for a missing or another Provider's id.</returns>
    public Task<CustomerDetails?> HandleAsync(GetCustomerQuery query, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(query);

        return reader.FindAsync(query.CustomerId, cancellationToken);
    }
}