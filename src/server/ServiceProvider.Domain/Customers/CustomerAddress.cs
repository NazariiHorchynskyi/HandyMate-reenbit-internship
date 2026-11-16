namespace ServiceProvider.Domain.Customers;

/// <summary>
/// One Address of a <see cref="Customer"/>, part of it: it loads, saves and is isolated together with it (stored in the
/// <c>CustomerAddresses</c> table).
/// </summary>
public sealed class CustomerAddress
{
    // Used by EF Core to materialize rows.
    private CustomerAddress()
    {
        Text = string.Empty;
    }

    internal CustomerAddress(int position, string text, CustomerAddressLabel label, string? otherLabel)
    {
        Position = position;
        Text = text;
        Label = label;
        OtherLabel = otherLabel;
    }

    /// <summary>The place in the Customer's list, from 0.</summary>
    public int Position { get; private set; }

    /// <summary>The Address as one line of text, in its cleaned-up form (<see cref="CustomerRules.CleanText"/>).</summary>
    public string Text { get; private set; }

    public CustomerAddressLabel Label { get; private set; }

    /// <summary>The label text, e.g. <c>Lake house</c>; set only when <see cref="Label"/> is <see cref="CustomerAddressLabel.Other"/>.</summary>
    public string? OtherLabel { get; private set; }

    internal void Set(string text, CustomerAddressLabel label, string? otherLabel)
    {
        Text = text;
        Label = label;
        OtherLabel = otherLabel;
    }
}