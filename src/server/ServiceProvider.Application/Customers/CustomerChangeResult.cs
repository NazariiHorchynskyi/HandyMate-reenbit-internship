using ServiceProvider.Application.Customers.GetCustomer;

namespace ServiceProvider.Application.Customers;

/// <summary>
/// Outcome of a Customer create or edit: the saved card, field errors, not found (a missing or another Provider's id),
/// or changed elsewhere (the version is out of date). Expected outcomes, not exceptions; the API maps each one to a
/// response.
/// </summary>
public sealed class CustomerChangeResult
{
    private CustomerChangeResult(CustomerChangeStatus status, CustomerDetails? customer, IReadOnlyList<CustomerError> errors)
    {
        Status = status;
        Customer = customer;
        Errors = errors;
    }

    public CustomerChangeStatus Status { get; }

    /// <summary>The saved card; set only when <see cref="Status"/> is <see cref="CustomerChangeStatus.Saved"/>.</summary>
    public CustomerDetails? Customer { get; }

    /// <summary>Every field error; set only when <see cref="Status"/> is <see cref="CustomerChangeStatus.Invalid"/>.</summary>
    public IReadOnlyList<CustomerError> Errors { get; }

    public static CustomerChangeResult Saved(CustomerDetails customer) => new(CustomerChangeStatus.Saved, customer, []);

    public static CustomerChangeResult Invalid(IReadOnlyList<CustomerError> errors) => new(CustomerChangeStatus.Invalid, null, errors);

    public static CustomerChangeResult NotFound() => new(CustomerChangeStatus.NotFound, null, []);

    public static CustomerChangeResult ChangedElsewhere() => new(CustomerChangeStatus.ChangedElsewhere, null, []);
}