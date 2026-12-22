namespace ServiceProvider.Application.Providers;

/// <summary>
/// Stable error codes of the Company profile (Story 1.5) and the Tax settings (Story 1.8). They are a public contract: the frontend maps each code to
/// text, so a code is never renamed. The <c>field</c> of the error says where it belongs (one code for each kind of
/// rule, Design Note 1.5-T1, decision E).
/// </summary>
/// <remarks>Application handlers return these codes; the Api's ErrorCodes references them, so each string is defined once.</remarks>
public static class ProfileErrorCodes
{
    /// <summary>Onboarding or an edit without a business name (field <c>businessName</c>).</summary>
    public const string BusinessNameRequired = "profile.business_name_required";

    /// <summary>
    /// The business name has a character other than Latin letters without accents (A-Z, a-z), digits, the space and
    /// <c>. , ' " &amp; / ( ) ! -</c>, or no letter or digit at all (field <c>businessName</c>).
    /// </summary>
    public const string BusinessNameInvalid = "profile.business_name_invalid";

    /// <summary>Onboarding without a phone number (field <c>phone</c>).</summary>
    public const string PhoneRequired = "profile.phone_required";

    /// <summary>An edit without any phone number (field <c>phones</c>).</summary>
    public const string PhonesRequired = "profile.phones_required";

    /// <summary>A phone number that is not a 10-digit US number (field <c>phone</c> or <c>phones[i]</c>).</summary>
    public const string PhoneInvalid = "profile.phone_invalid";

    /// <summary>More phone numbers than allowed (field <c>phones</c>).</summary>
    public const string TooManyPhones = "profile.too_many_phones";

    /// <summary>
    /// The business name (field <c>businessName</c>), the cleaned-up address (field <c>address</c>), the email (field
    /// <c>email</c>) or the cleaned-up tax name (field <c>taxName</c>) is too long.
    /// </summary>
    public const string TooLong = "profile.too_long";

    /// <summary>
    /// The address has a character other than Latin letters, digits, the space and <c>. , ' " &amp; / ( ) ! - # : ;</c>
    /// (field <c>address</c>).
    /// </summary>
    public const string AddressInvalid = "profile.address_invalid";

    /// <summary>The profile email is not a valid email address, e.g. <c>abc</c> or <c>Name &lt;a@b.com&gt;</c> (field <c>email</c>).</summary>
    public const string EmailInvalid = "profile.email_invalid";

    /// <summary>
    /// The logo is not a JPG or PNG, judged by the first bytes of the file and not by its <c>Content-Type</c>; WebP,
    /// HEIC, GIF, an empty file and a missing file too (field <c>logo</c>).
    /// </summary>
    public const string LogoTypeInvalid = "profile.logo_type_invalid";

    /// <summary>The logo is over 1 MB or over 4096 px on a side (field <c>logo</c>).</summary>
    public const string LogoTooLarge = "profile.logo_too_large";

    /// <summary>A Tax settings edit without a tax rate (field <c>taxRate</c>).</summary>
    public const string TaxRateRequired = "profile.tax_rate_required";

    /// <summary>The tax rate is below 0, above 100 or has more than 3 decimal places (field <c>taxRate</c>).</summary>
    public const string TaxRateInvalid = "profile.tax_rate_invalid";

    /// <summary>A tax rate above 0 without a tax name (field <c>taxName</c>).</summary>
    public const string TaxNameRequired = "profile.tax_name_required";

    /// <summary>
    /// The tax name has a character other than Latin letters, the space and <c>- . , ' &amp; / ( )</c>; digits too
    /// (field <c>taxName</c>).
    /// </summary>
    public const string TaxNameInvalid = "profile.tax_name_invalid";

    /// <summary>The time zone is missing or matches none of the supported US time zones (field <c>timeZoneId</c>).</summary>
    public const string TimeZoneInvalid = "profile.time_zone_invalid";
}