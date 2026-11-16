namespace ServiceProvider.Domain.Customers;

/// <summary>What an Address is to the Customer. Stored by name, so the order of the values can change freely.</summary>
public enum CustomerAddressLabel
{
    Home,
    Rental,
    Work,

    /// <summary>Anything else; the Address then has its own label text (<see cref="CustomerAddress.OtherLabel"/>).</summary>
    Other,
}