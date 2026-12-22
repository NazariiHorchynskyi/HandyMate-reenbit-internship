namespace ServiceProvider.Application.Customers;

/// <summary>
/// Stable error codes of the Customer card (Story 2.1, Design Note 2.1-T2). They are a public contract: the frontend
/// maps each code to text, so a code is never renamed. The <c>field</c> of the error says where it belongs (one code for
/// each kind of rule, as decided for the Company profile in Design Note 1.5-T1, decision E).
/// </summary>
/// <remarks>Application handlers return these codes; the Api's ErrorCodes references them, so each string is defined once.</remarks>
public static class CustomerErrorCodes
{
    /// <summary>No name (field <c>name</c>).</summary>
    public const string NameRequired = "customer.name_required";

    /// <summary>
    /// A name with a character other than letters, the space and <c>- ' .</c>, or with no letter at all (field <c>name</c>
    /// or <c>onSiteContactName</c>).
    /// </summary>
    public const string NameInvalid = "customer.name_invalid";

    /// <summary>No email (field <c>email</c>). The text is not agreed yet; the client shows the wrong-email text.</summary>
    public const string EmailRequired = "customer.email_required";

    /// <summary>Not a valid email address, e.g. <c>abc</c> or <c>Name &lt;a@b.com&gt;</c> (field <c>email</c>).</summary>
    public const string EmailInvalid = "customer.email_invalid";

    /// <summary>A phone number that is not a 10-digit US number (field <c>phones[i]</c> or <c>onSiteContactPhone</c>).</summary>
    public const string PhoneInvalid = "customer.phone_invalid";

    /// <summary>More than 3 phone numbers (field <c>phones</c>).</summary>
    public const string TooManyPhones = "customer.too_many_phones";

    /// <summary>More than 3 Addresses (field <c>addresses</c>).</summary>
    public const string TooManyAddresses = "customer.too_many_addresses";

    /// <summary>An Address entry without its text (field <c>addresses[i].text</c>).</summary>
    public const string AddressRequired = "customer.address_required";

    /// <summary>
    /// An Address or an Other label with a character other than letters, digits, the space and
    /// <c>. , ' " &amp; / ( ) ! - # : ;</c> (field <c>addresses[i].text</c> or <c>addresses[i].otherLabel</c>).
    /// </summary>
    public const string AddressInvalid = "customer.address_invalid";

    /// <summary>An Address without a label: Home, Rental, Work or Other (field <c>addresses[i].label</c>).</summary>
    public const string AddressLabelRequired = "customer.address_label_required";

    /// <summary>An Address labelled Other without its label text (field <c>addresses[i].otherLabel</c>).</summary>
    public const string OtherLabelRequired = "customer.other_label_required";

    /// <summary>The private notes are over 1,000 characters (field <c>privateNotes</c>).</summary>
    public const string NotesTooLong = "customer.notes_too_long";

    /// <summary>
    /// The name, the email, an Address, an Other label or the On-site contact's name is too long (field <c>name</c>,
    /// <c>email</c>, <c>addresses[i].text</c>, <c>addresses[i].otherLabel</c> or <c>onSiteContactName</c>).
    /// </summary>
    public const string TooLong = "customer.too_long";

    /// <summary>
    /// Another Customer of the same Provider has one of the phone numbers (Design Note 2.1-T3). A warning, not a field
    /// error: nothing was saved, the answer names that Customer, and the same request with <c>saveAnyway</c> saves.
    /// </summary>
    public const string DuplicatePhone = "customer.duplicate_phone";

    /// <summary>
    /// The Customer has a Job, so they can only be archived, or is already archived (Story 2.3, Design Note 2.3-T6). Not a
    /// field error; nothing was deleted.
    /// </summary>
    public const string CannotBeDeleted = "customer.cannot_be_deleted";
}