using ServiceProvider.Application.Customers.GetCustomer;
using ServiceProvider.Domain.Customers;

namespace ServiceProvider.Application.Customers.UpdateCustomer;

/// <summary>
/// Replaces the whole Customer card (Story 2.1, P-10). An edit made from an older version is refused, so a save on one
/// device never silently overwrites a save on another, as on the Company profile (Design Note 2.1-T2). An archive or a
/// restore raises the version too, so a form that was open during one gets the same conflict (Design Note 2.3-T2).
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

        // After the version check, so a stale edit never gets a warning; before Update, which changes the loaded
        // Customer. Only the numbers the Customer does not have yet are looked up (Design Note 2.1-T3): a number it
        // already has, shared with another Customer and saved with "save anyway", is not asked about again on every edit.
        var savedNumbers = customer.Phones.Select(phone => phone.Number).ToHashSet();
        List<string> added = [.. card.PhoneNumbers().Where(number => !savedNumbers.Contains(number))];
        if (!command.SaveAnyway
            && added.Count > 0
            && await repository.FindOtherWithPhoneAsync(added, customer.Id, cancellationToken) is { } duplicate)
        {
            return CustomerChangeResult.DuplicatePhone(duplicate);
        }

        // Read before the save, so a failure here leaves the Customer unchanged.
        var hasJobs = await repository.HasJobsAsync(customer.Id, cancellationToken);

        var shownBefore = ShownOnDocuments(customer);
        customer.Update(
            card.Name!,
            card.Email!,
            card.PhonesToSave(),
            card.AddressesToSave(),
            card.OnSiteContactName,
            card.OnSiteContactPhone,
            card.PrivateNotes);

        // A save that got in between the version check above and this one is caught by the database.
        // Open documents show the name and the first phone, so only a change of those concerns them (BUG-054).
        var saved = ShownOnDocuments(customer) == shownBefore
            ? await repository.SaveChangesAsync(cancellationToken)
            : await repository.SaveShownDetailsAsync(customer.Id, cancellationToken);
        return saved
            ? CustomerChangeResult.Saved(CustomerDetails.From(customer, hasJobs))
            : CustomerChangeResult.ChangedElsewhere();
    }

    private static (string Name, string? Phone) ShownOnDocuments(Customer customer) =>
        (customer.Name, customer.Phones.Select(phone => phone.Number).FirstOrDefault());
}