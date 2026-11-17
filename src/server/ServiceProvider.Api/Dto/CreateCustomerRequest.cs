namespace ServiceProvider.Api.Dto;

/// <summary>Body of <c>POST /api/customers</c>: a new Customer card. Only the name and the email are required.</summary>
/// <param name="Name">A person's first and last name in one field, or a business name; required. Cleaned up like an Address, up to 100 characters, letters (accents included), the digits 0-9, the space and <c>. , ' " &amp; / ( ) ! -</c>, with at least one letter or digit.</param>
/// <param name="Email">Required; trimmed and saved as typed, up to 254 characters and a valid email address.</param>
/// <param name="Phones">0 to 3 phone numbers, 10-digit US numbers in any common format (a leading +1 or 1 is removed), in the order to save. Saved and returned as 10 digits.</param>
/// <param name="Addresses">0 to 3 Addresses, in the order to save.</param>
/// <param name="OnSiteContactName">Whoever meets the Provider on site; optional, the same rules as <c>name</c>.</param>
/// <param name="OnSiteContactPhone">Optional, the same rules as a phone. A name or a phone alone is fine.</param>
/// <param name="PrivateNotes">"Notes (only you see these)"; optional, trimmed, up to 1,000 characters (<c>customer.notes_too_long</c>). Returned only on the Customer card endpoints.</param>
/// <param name="SaveAnyway">Optional. Save although another Customer of the Provider has one of the phone numbers: without it that case saves nothing and returns <c>409 customer.duplicate_phone</c> with that Customer's id and name.</param>
/// <remarks>Nullable on purpose: a missing value is a field error from the handler, not a generic <c>validation.failed</c> from model binding.</remarks>
public sealed record CreateCustomerRequest(
    string? Name,
    string? Email,
    IReadOnlyList<string?>? Phones,
    IReadOnlyList<CustomerAddressRequest?>? Addresses,
    string? OnSiteContactName,
    string? OnSiteContactPhone,
    string? PrivateNotes,
    bool SaveAnyway = false);