namespace ServiceProvider.Domain.Customers;

/// <summary>An Address as typed, given to <see cref="Customer.Create"/> or <see cref="Customer.Update"/>.</summary>
/// <param name="Text">The Address as one line of text; cleaned up and checked by <see cref="Customer"/>.</param>
/// <param name="Label">Home, Rental, Work or Other.</param>
/// <param name="OtherLabel">The label text; required with <see cref="CustomerAddressLabel.Other"/>, ignored with any other label.</param>
public sealed record CustomerAddressInput(string? Text, CustomerAddressLabel Label, string? OtherLabel = null);