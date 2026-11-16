namespace ServiceProvider.Domain.Customers;

/// <summary>
/// One phone number of a <see cref="Customer"/>, part of it: it loads, saves and is isolated together with it (stored
/// in the <c>CustomerPhones</c> table).
/// </summary>
public sealed class CustomerPhone
{
    // Used by EF Core to materialize rows.
    private CustomerPhone()
    {
        Number = string.Empty;
    }

    internal CustomerPhone(int position, string number)
    {
        Position = position;
        Number = number;
    }

    /// <summary>The place in the Customer's list, from 0.</summary>
    public int Position { get; private set; }

    /// <summary>10 digits, e.g. <c>5552345678</c>; the client formats them for display.</summary>
    public string Number { get; internal set; }
}