using ServiceProvider.Application.Customers.GetCustomer;

namespace ServiceProvider.Application.Customers.UpdateCustomer;

/// <summary>
/// Replaces the whole Customer card (Story 2.1, P-10). An edit made from an older version is refused, so a save on one
/// device never silently overwrites a save on another, as on the Company profile (Design Note 2.1-T2).
/// </summary>
public sealed class UpdateCustomerCommandHandler(ICustomerRepository repository)
{
    public async Task<CustomerChangeResult> HandleAsync(UpdateCustomerCommand command, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(command);

        // Before loading: the answer to bad input does not depend on whether the id exists.
        var errors = CustomerValidator.Validate(command.Card);
        if (errors.Count > 0)
        {
            return CustomerChangeResult.Invalid(errors);
        }

        var customer = await repository.FindAsync(command.CustomerId, cancellationToken);
        if (customer is null)
        {
            return CustomerChangeResult.NotFound();
        }

        if (customer.Version != command.Version)
        {
            return CustomerChangeResult.ChangedElsewhere();
        }

        var card = command.Card;
        customer.Update(
            card.Name!,
            card.Email!,
            card.PhonesToSave(),
            card.AddressesToSave(),
            card.OnSiteContactName,
            card.OnSiteContactPhone,
            card.PrivateNotes);

        // A save that got in between the version check above and this one is caught by the database.
        return await repository.SaveChangesAsync(cancellationToken)
            ? CustomerChangeResult.Saved(CustomerDetails.From(customer))
            : CustomerChangeResult.ChangedElsewhere();
    }
}