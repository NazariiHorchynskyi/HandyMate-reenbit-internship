using System.Text.Json.Serialization;

using ServiceProvider.Domain.Customers;

namespace ServiceProvider.Api.Dto;

/// <summary>One Address of a Customer card, as typed.</summary>
/// <param name="Text">The Address as one line of text; required. Cleaned up first (curly quotes become straight ones, the ends are trimmed, every run of whitespace becomes one space); up to 250 characters, made of letters (accents included), digits, the space, the ampersand and <c>. , ' " / ( ) ! - # : ;</c>.</param>
/// <param name="Label"><c>Home</c>, <c>Rental</c>, <c>Work</c> or <c>Other</c>; required (<c>customer.address_label_required</c>). Any other string makes the whole body unreadable (<c>validation.failed</c> without field errors).</param>
/// <param name="OtherLabel">The label text with <c>Other</c>: required (<c>customer.other_label_required</c>), up to 20 characters, the same characters as the Address. Ignored and saved as null with any other label.</param>
public sealed record CustomerAddressRequest(
    string? Text,
    [property: JsonConverter(typeof(JsonStringEnumConverter<CustomerAddressLabel>))] CustomerAddressLabel? Label,
    string? OtherLabel);