namespace ServiceProvider.Application.Providers;

/// <summary>
/// Stable error codes of the Company profile (Story 1.5). They are a public contract: the frontend maps each code to
/// text, so a code is never renamed. The <c>field</c> of the error says where it belongs (one code for each kind of
/// rule, Design Note 1.5-T1, decision E).
/// </summary>
/// <remarks>Application handlers return these codes; the Api's ErrorCodes references them, so each string is defined once.</remarks>
public static class ProfileErrorCodes
{
    /// <summary>Onboarding without a phone number (field <c>phone</c>).</summary>
    public const string PhoneRequired = "profile.phone_required";

    /// <summary>An edit without any phone number (field <c>phones</c>).</summary>
    public const string PhonesRequired = "profile.phones_required";

    /// <summary>A phone number that is not a 10-digit US number (field <c>phone</c> or <c>phones[i]</c>).</summary>
    public const string PhoneInvalid = "profile.phone_invalid";

    /// <summary>More phone numbers than allowed (field <c>phones</c>).</summary>
    public const string TooManyPhones = "profile.too_many_phones";

    /// <summary>The business name (field <c>businessName</c>) or the whole address (field <c>address</c>) is too long.</summary>
    public const string TooLong = "profile.too_long";

    /// <summary>The state is not the two-letter code of a US state or DC (field <c>address.state</c>).</summary>
    public const string StateInvalid = "profile.state_invalid";

    /// <summary>The ZIP code is not <c>12345</c> or <c>12345-6789</c> (field <c>address.zip</c>).</summary>
    public const string ZipInvalid = "profile.zip_invalid";
}