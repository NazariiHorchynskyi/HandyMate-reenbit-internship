using ServiceProvider.Application.Customers.GetCustomer;

namespace ServiceProvider.Application.Customers;

/// <summary>
/// Outcome of a Customer create or edit: the saved card, field errors, not found (a missing or another Provider's id),
/// changed elsewhere (the version is out of date), or a duplicate phone (a warning that names the other Customer).
/// Expected outcomes, not exceptions; the API maps each one to a response.
/// </summary>
public sealed class CustomerChangeResult
{
    private CustomerChangeResult(
        CustomerChangeStatus status,
        CustomerDetails? customer,
        IReadOnlyList<CustomerError> errors,
        DuplicateCustomer? duplicate = null)
    {
        Status = status;
        Customer = customer;
        Errors = errors;
        Duplicate = duplicate;
    }

    public CustomerChangeStatus Status { get; }

    /// <summary>The saved card; set only when <see cref="Status"/> is <see cref="CustomerChangeStatus.Saved"/>.</summary>
    public CustomerDetails? Customer { get; }

    /// <summary>Every field error; set only when <see cref="Status"/> is <see cref="CustomerChangeStatus.Invalid"/>.</summary>
    public IReadOnlyList<CustomerError> Errors { get; }

    /// <summary>The other Customer that has one of the phones; set only when <see cref="Status"/> is <see cref="CustomerChangeStatus.DuplicatePhone"/>.</summary>
    public DuplicateCustomer? Duplicate { get; }

    public static CustomerChangeResult Saved(CustomerDetails customer) => new(CustomerChangeStatus.Saved, customer, []);

    public static CustomerChangeResult Invalid(IReadOnlyList<CustomerError> errors) => new(CustomerChangeStatus.Invalid, null, errors);

    public static CustomerChangeResult NotFound() => new(CustomerChangeStatus.NotFound, null, []);

    public static CustomerChangeResult ChangedElsewhere() => new(CustomerChangeStatus.ChangedElsewhere, null, []);

    public static CustomerChangeResult DuplicatePhone(DuplicateCustomer duplicate)
    {
        ArgumentNullException.ThrowIfNull(duplicate);

        return new(CustomerChangeStatus.DuplicatePhone, null, [], duplicate);
    }
}