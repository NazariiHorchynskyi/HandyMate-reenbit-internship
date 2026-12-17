using ServiceProvider.Application.Customers.GetCustomer;
using ServiceProvider.Application.Providers;
using ServiceProvider.Domain.Customers;

namespace ServiceProvider.Application.Customers.CreateCustomer;

/// <summary>
/// Creates a Customer card for the signed-in Provider (Story 2.1, P-10). The Provider comes from the access token
/// (<see cref="ICurrentProvider"/>), so a Customer can only ever be created for oneself (Design Note 2.1-T2).
/// </summary>
public sealed class CreateCustomerCommandHandler(
    ICustomerRepository repository,
    ICurrentProvider currentProvider,
    TimeProvider timeProvider)
{
    public async Task<CustomerChangeResult> HandleAsync(CreateCustomerCommand command, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(command);

        var errors = CustomerValidator.Validate(command.Card);
        if (errors.Count > 0)
        {
            return CustomerChangeResult.Invalid(errors);
        }

        // Every endpoint requires a token with a valid provider_id, so a missing one is a bug, not an expected outcome.
        var providerId = currentProvider.ProviderId
            ?? throw new InvalidOperationException("A Customer can be created only by a signed-in Provider.");

        var card = command.Card;

        // A warning, not an error: nothing is added unless the Provider said "save anyway" (Design Note 2.1-T3).
        if (!command.SaveAnyway
            && await repository.FindOtherWithPhoneAsync(card.PhoneNumbers(), null, cancellationToken) is { } duplicate)
        {
            return CustomerChangeResult.DuplicatePhone(duplicate);
        }

        var customer = Customer.Create(
            providerId,
            timeProvider.GetUtcNow(),
            card.Name!,
            card.Email!,
            card.PhonesToSave(),
            card.AddressesToSave(),
            card.OnSiteContactName,
            card.OnSiteContactPhone,
            card.PrivateNotes);
        repository.Add(customer);

        // A new row cannot collide with another save's version; anything else is a database error and is thrown.
        if (!await repository.SaveChangesAsync(cancellationToken))
        {
            throw new InvalidOperationException("A new Customer was reported as changed elsewhere.");
        }

        // A new Customer has no Job yet.
        return CustomerChangeResult.Saved(CustomerDetails.From(customer, hasJobs: false));
    }
}