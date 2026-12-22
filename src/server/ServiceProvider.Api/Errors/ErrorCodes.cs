using System.Reflection;

using ServiceProvider.Application.Auth;
using ServiceProvider.Application.CatalogItems;
using ServiceProvider.Application.Customers;
using ServiceProvider.Application.Estimates;
using ServiceProvider.Application.Invoices;
using ServiceProvider.Application.Jobs;
using ServiceProvider.Application.Providers;

namespace ServiceProvider.Api.Errors;

/// <summary>
/// Stable machine-readable error codes returned in the <c>code</c> field of error responses.
/// The string value is the public contract with the client: never rename a shipped code.
/// </summary>
internal static class ErrorCodes
{
    /// <summary>An unhandled server error.</summary>
    public const string Unexpected = "server.unexpected";

    /// <summary>The access token is missing, expired or invalid; the client refreshes it or signs in again.</summary>
    public const string Unauthorized = "auth.unauthorized";

    /// <summary>The request body or its fields are invalid; per-field codes are in <c>errors</c>.</summary>
    public const string ValidationFailed = "validation.failed";

    /// <summary>Too many requests from this client; try again later.</summary>
    public const string RateLimitExceeded = "rate_limit.exceeded";

    /// <summary>
    /// The record does not exist or belongs to another Provider; the two cases are never told apart
    /// (Design Note 1.3-T5, decision 5).
    /// </summary>
    public const string NotFound = "resource.not_found";

    /// <summary>
    /// The record was changed by another save after the client read it (an edit sent an old version); the client
    /// reloads it (Design Note 1.5-T1, decision B).
    /// </summary>
    public const string ChangedElsewhere = "resource.changed_elsewhere";

    // Auth codes are produced by Application handlers; the strings are defined once, in AuthErrorCodes.

    /// <summary>The email is empty, too long or not a valid address (field error).</summary>
    public const string EmailInvalid = AuthErrorCodes.EmailInvalid;

    /// <summary>The password breaks D2 or is too long (field error).</summary>
    public const string PasswordTooWeak = AuthErrorCodes.PasswordTooWeak;

    /// <summary>The account could not be created; never says that the email is registered (D6).</summary>
    public const string SignUpFailed = AuthErrorCodes.SignUpFailed;

    /// <summary>The email confirmation link is wrong, changed or expired; the client offers to send a new one.</summary>
    public const string ConfirmationLinkInvalid = AuthErrorCodes.ConfirmationLinkInvalid;

    /// <summary>The email has an account but the password is wrong.</summary>
    public const string InvalidCredentials = AuthErrorCodes.InvalidCredentials;

    /// <summary>No account has this email (sign-in and forgot-password); the client offers to create one.</summary>
    public const string AccountNotFound = AuthErrorCodes.AccountNotFound;

    /// <summary>The refresh token is unknown, expired, revoked or already used; sign in again.</summary>
    public const string RefreshTokenInvalid = AuthErrorCodes.RefreshTokenInvalid;

    // Company profile codes are produced by Application handlers; the strings are defined once, in ProfileErrorCodes.

    /// <summary>Onboarding or a profile edit without a business name (field error).</summary>
    public const string BusinessNameRequired = ProfileErrorCodes.BusinessNameRequired;

    /// <summary>The business name has a character that is not allowed, or no letter or digit (field error).</summary>
    public const string BusinessNameInvalid = ProfileErrorCodes.BusinessNameInvalid;

    /// <summary>Onboarding without a phone number (field error).</summary>
    public const string PhoneRequired = ProfileErrorCodes.PhoneRequired;

    /// <summary>A profile edit without any phone number (field error).</summary>
    public const string PhonesRequired = ProfileErrorCodes.PhonesRequired;

    /// <summary>A phone number that is not a 10-digit US number (field error).</summary>
    public const string PhoneInvalid = ProfileErrorCodes.PhoneInvalid;

    /// <summary>More phone numbers than allowed (field error).</summary>
    public const string TooManyPhones = ProfileErrorCodes.TooManyPhones;

    /// <summary>The business name, the cleaned-up address, the email or the cleaned-up tax name is too long (field error).</summary>
    public const string ProfileTooLong = ProfileErrorCodes.TooLong;

    /// <summary>The address has a character that is not allowed (field error).</summary>
    public const string AddressInvalid = ProfileErrorCodes.AddressInvalid;

    /// <summary>The profile email is not a valid email address (field error).</summary>
    public const string ProfileEmailInvalid = ProfileErrorCodes.EmailInvalid;

    /// <summary>The logo is not a JPG or PNG, judged by the file itself and not by its Content-Type (field error).</summary>
    public const string LogoTypeInvalid = ProfileErrorCodes.LogoTypeInvalid;

    /// <summary>The logo is over 1 MB or over 4096 px on a side (field error).</summary>
    public const string LogoTooLarge = ProfileErrorCodes.LogoTooLarge;

    /// <summary>A Tax settings edit without a tax rate (field error).</summary>
    public const string TaxRateRequired = ProfileErrorCodes.TaxRateRequired;

    /// <summary>The tax rate is below 0, above 100 or has more than 3 decimal places (field error).</summary>
    public const string TaxRateInvalid = ProfileErrorCodes.TaxRateInvalid;

    /// <summary>A tax rate above 0 without a tax name (field error).</summary>
    public const string TaxNameRequired = ProfileErrorCodes.TaxNameRequired;

    /// <summary>The tax name has a character that is not allowed (field error).</summary>
    public const string TaxNameInvalid = ProfileErrorCodes.TaxNameInvalid;

    /// <summary>The time zone is missing or matches none of the supported US time zones (field error).</summary>
    public const string TimeZoneInvalid = ProfileErrorCodes.TimeZoneInvalid;

    /// <summary>The password reset link is wrong, changed, expired or already used; the client offers to request a new one.</summary>
    public const string ResetLinkInvalid = AuthErrorCodes.ResetLinkInvalid;

    /// <summary>Password change: the current password is wrong or empty (field error on <c>currentPassword</c>).</summary>
    public const string CurrentPasswordWrong = AuthErrorCodes.CurrentPasswordWrong;

    /// <summary>Password change: the new password equals the current one (field error on <c>newPassword</c>).</summary>
    public const string PasswordUnchanged = AuthErrorCodes.PasswordUnchanged;

    // Customer card codes (Story 2.1) are produced by Application handlers; the strings are defined once, in CustomerErrorCodes.

    /// <summary>A Customer without a name (field error).</summary>
    public const string CustomerNameRequired = CustomerErrorCodes.NameRequired;

    /// <summary>A Customer or On-site contact name with a character other than letters, the space and <c>- ' .</c> (field error).</summary>
    public const string CustomerNameInvalid = CustomerErrorCodes.NameInvalid;

    /// <summary>A Customer without an email (field error).</summary>
    public const string CustomerEmailRequired = CustomerErrorCodes.EmailRequired;

    /// <summary>A Customer email that is not a valid email address (field error).</summary>
    public const string CustomerEmailInvalid = CustomerErrorCodes.EmailInvalid;

    /// <summary>A Customer or On-site contact phone that is not a 10-digit US number (field error).</summary>
    public const string CustomerPhoneInvalid = CustomerErrorCodes.PhoneInvalid;

    /// <summary>More than 3 Customer phone numbers (field error).</summary>
    public const string CustomerTooManyPhones = CustomerErrorCodes.TooManyPhones;

    /// <summary>More than 3 Customer Addresses (field error).</summary>
    public const string CustomerTooManyAddresses = CustomerErrorCodes.TooManyAddresses;

    /// <summary>A Customer Address without its text (field error).</summary>
    public const string CustomerAddressRequired = CustomerErrorCodes.AddressRequired;

    /// <summary>A Customer Address or Other label with a character that is not allowed (field error).</summary>
    public const string CustomerAddressInvalid = CustomerErrorCodes.AddressInvalid;

    /// <summary>A Customer Address without a label (field error).</summary>
    public const string CustomerAddressLabelRequired = CustomerErrorCodes.AddressLabelRequired;

    /// <summary>A Customer Address labelled Other without its label text (field error).</summary>
    public const string CustomerOtherLabelRequired = CustomerErrorCodes.OtherLabelRequired;

    /// <summary>Customer private notes over 1,000 characters (field error).</summary>
    public const string CustomerNotesTooLong = CustomerErrorCodes.NotesTooLong;

    /// <summary>A Customer name, email, Address, Other label or On-site contact name that is too long (field error).</summary>
    public const string CustomerTooLong = CustomerErrorCodes.TooLong;

    /// <summary>Another Customer of the same Provider has one of the phone numbers; the answer names it, and "save anyway" saves.</summary>
    public const string CustomerDuplicatePhone = CustomerErrorCodes.DuplicatePhone;

    /// <summary>The Customer has a Job, in any status, so they can only be archived, or is already archived; nothing was deleted (409, Story 2.3).</summary>
    public const string CustomerCannotBeDeleted = CustomerErrorCodes.CannotBeDeleted;

    // Catalog item codes (Story 2.4) are produced by Application handlers; the strings are defined once, in CatalogItemErrorCodes.

    /// <summary>A catalog item without a name, or with spaces only (field error).</summary>
    public const string CatalogItemNameRequired = CatalogItemErrorCodes.NameRequired;

    /// <summary>A catalog item name over 100 characters after trimming (field error).</summary>
    public const string CatalogItemNameTooLong = CatalogItemErrorCodes.NameTooLong;

    /// <summary>A catalog item name with a line break (field error).</summary>
    public const string CatalogItemNameInvalid = CatalogItemErrorCodes.NameInvalid;

    /// <summary>A catalog item without a Unit price (field error).</summary>
    public const string CatalogItemPriceRequired = CatalogItemErrorCodes.PriceRequired;

    /// <summary>A Unit price below 0, above 999,999.99 or with more than 2 decimal places (field error).</summary>
    public const string CatalogItemPriceOutOfRange = CatalogItemErrorCodes.PriceOutOfRange;

    /// <summary>A catalog item without a Type (field error).</summary>
    public const string CatalogItemTypeRequired = CatalogItemErrorCodes.TypeRequired;

    /// <summary>A catalog item without a Tax status (field error).</summary>
    public const string CatalogItemTaxStatusRequired = CatalogItemErrorCodes.TaxStatusRequired;

    // Job and Visit codes (Story 3.1) are produced by Application handlers; the strings are defined once, in JobErrorCodes.

    /// <summary>A Job without a Customer (field error).</summary>
    public const string JobCustomerRequired = JobErrorCodes.CustomerRequired;

    /// <summary>A Job whose Customer does not exist or is another Provider's (field error on <c>customerId</c>).</summary>
    public const string JobCustomerNotFound = JobErrorCodes.CustomerNotFound;

    /// <summary>A Job without a description, or with spaces only (field error).</summary>
    public const string JobDescriptionRequired = JobErrorCodes.DescriptionRequired;

    /// <summary>A Job description over 100 characters after trimming (field error).</summary>
    public const string JobDescriptionTooLong = JobErrorCodes.DescriptionTooLong;

    /// <summary>A Job description with a line break (field error).</summary>
    public const string JobDescriptionInvalid = JobErrorCodes.DescriptionInvalid;

    /// <summary>A Job address over 250 characters after cleaning up (field error).</summary>
    public const string JobAddressTooLong = JobErrorCodes.AddressTooLong;

    /// <summary>A Job address with a character the Customer address rule refuses (field error).</summary>
    public const string JobAddressInvalid = JobErrorCodes.AddressInvalid;

    /// <summary>A Job without a Visit (field error).</summary>
    public const string JobVisitsRequired = JobErrorCodes.VisitsRequired;

    /// <summary>A Job with more than 5 Visits (field error).</summary>
    public const string JobTooManyVisits = JobErrorCodes.TooManyVisits;

    /// <summary>A Visit without a date (field error).</summary>
    public const string VisitDateRequired = JobErrorCodes.VisitDateRequired;

    /// <summary>A Visit of a new Job, or an added or changed Visit, that would already be over in the Provider's time zone: its day and its end have both passed (field error, Design Note 3.3-T1b, decision E1).</summary>
    public const string VisitDateInPast = JobErrorCodes.VisitDateInPast;

    /// <summary>A Visit without a start time (field error).</summary>
    public const string VisitStartTimeRequired = JobErrorCodes.VisitStartTimeRequired;

    /// <summary>A Visit without an end time (field error).</summary>
    public const string VisitEndTimeRequired = JobErrorCodes.VisitEndTimeRequired;

    /// <summary>A Visit whose end time equals its start time (field error); an earlier end means the next day (decision F).</summary>
    public const string VisitEndNotAfterStart = JobErrorCodes.VisitEndNotAfterStart;

    /// <summary>A Visit without a purpose, or with spaces only (field error).</summary>
    public const string VisitPurposeRequired = JobErrorCodes.VisitPurposeRequired;

    /// <summary>A Visit purpose over 100 characters after trimming (field error).</summary>
    public const string VisitPurposeTooLong = JobErrorCodes.VisitPurposeTooLong;

    /// <summary>A Visit purpose with a line break (field error).</summary>
    public const string VisitPurposeInvalid = JobErrorCodes.VisitPurposeInvalid;

    /// <summary>A Visit that is over (its day and its end have both passed) is changed or deleted (field error on <c>visitId</c>).</summary>
    public const string VisitPastLocked = JobErrorCodes.VisitPastLocked;

    /// <summary>Cancel of a Completed Job (Story 3.5), or the edit or delete of one (Story 3.6); field error on <c>id</c>.</summary>
    public const string JobCompletedLocked = JobErrorCodes.CompletedLocked;

    /// <summary>Cancel of a Job that is already Canceled (field error on <c>id</c>).</summary>
    public const string JobAlreadyCanceled = JobErrorCodes.AlreadyCanceled;

    /// <summary>Move to Active of a Job that is not Canceled (field error on <c>id</c>).</summary>
    public const string JobNotCanceled = JobErrorCodes.NotCanceled;

    /// <summary>A Visit is added, changed or deleted on a Completed or Canceled Job (field error on <c>jobId</c>), or a Canceled Job is edited or deleted (on <c>id</c>, Story 3.6).</summary>
    public const string JobLocked = JobErrorCodes.JobLocked;

    /// <summary>A new Estimate on a Job that already has an Invoice (field error on <c>jobId</c>, Design Note 4.5-T1; Story 5.2 makes it real).</summary>
    public const string JobInvoiced = JobErrorCodes.Invoiced;

    /// <summary>Generate link, Edit or Delete of an Invoice that is not Pending: Rejected, Paid or Canceled (field error on <c>id</c>, Stories 5.3, 5.7 and 5.8).</summary>
    public const string InvoiceNotPending = InvoiceErrorCodes.NotPending;

    // Estimate codes (Stories 4.1 and 4.2) are produced by Application handlers; the strings are defined once, in
    // EstimateErrorCodes and, for the Line item fields (each on items[i].field), in EstimateItemErrorCodes.

    /// <summary>A new or edited Estimate without a Line item (field error on <c>items</c>).</summary>
    public const string EstimateItemsRequired = EstimateErrorCodes.ItemsRequired;

    /// <summary>A new or edited Estimate with more than 20 Line items (field error on <c>items</c>; the item fields are not checked).</summary>
    public const string EstimateTooManyItems = EstimateErrorCodes.TooManyItems;

    /// <summary>An edit or a delete of an Estimate that is not a Draft (field error on <c>id</c>, Story 4.4).</summary>
    public const string EstimateNotDraft = EstimateErrorCodes.NotDraft;

    /// <summary>A revise of an Estimate that is not Not approved: a Draft, Approved or Canceled (field error on <c>id</c>, Story 4.11).</summary>
    public const string EstimateNotRevisable = EstimateErrorCodes.NotRevisable;

    /// <summary>An edit, a delete or a revise of an Estimate whose Job has an Invoice (field error on <c>id</c>, Story 5.1); checked after the status.</summary>
    public const string EstimateInvoiced = EstimateErrorCodes.Invoiced;

    /// <summary>A Taxable Line item and a tax rate of 0, not set up or 0% (field error on <c>items</c>; the Provider sets the rate in Settings).</summary>
    public const string EstimateTaxRateRequired = EstimateErrorCodes.TaxRateRequired;

    /// <summary>The Job already has an Estimate, or a second tap tried to make one (409).</summary>
    public const string EstimateAlreadyExists = EstimateErrorCodes.AlreadyExists;

    /// <summary>The Customer's link does not work: unknown token, deleted Estimate or an expired Draft's link (404, Story 4.7).</summary>
    public const string EstimateLinkExpired = EstimateErrorCodes.LinkExpired;

    /// <summary>The Customer's link opens a Canceled Estimate (410, Story 4.7).</summary>
    public const string EstimateCanceled = EstimateErrorCodes.Canceled;

    /// <summary>The Customer's link answers an Estimate that is already Approved or Not approved (409 with the saved answer in <c>answer</c>, Story 4.8).</summary>
    public const string EstimateAlreadyAnswered = EstimateErrorCodes.AlreadyAnswered;

    /// <summary>A rejection with an empty comment or one of spaces only (field error on <c>comment</c>, Story 4.9).</summary>
    public const string EstimateCommentRequired = EstimateErrorCodes.CommentRequired;

    /// <summary>A rejection with a comment over 1,000 characters after trimming (field error on <c>comment</c>, Story 4.9).</summary>
    public const string EstimateCommentTooLong = EstimateErrorCodes.CommentTooLong;

    /// <summary>A delete the guard refuses on an Active Job whose Estimate is not a Draft (field error on <c>id</c>, Story 3.6); a Canceled or Completed Job answers with its lock code first.</summary>
    public const string JobCannotBeDeleted = JobErrorCodes.CannotBeDeleted;

    /// <summary>A Line item without a name, or with spaces only (field error).</summary>
    public const string EstimateItemNameRequired = EstimateItemErrorCodes.NameRequired;

    /// <summary>A Line item name over 100 characters after trimming (field error).</summary>
    public const string EstimateItemNameTooLong = EstimateItemErrorCodes.NameTooLong;

    /// <summary>A Line item name with a line break (field error).</summary>
    public const string EstimateItemNameInvalid = EstimateItemErrorCodes.NameInvalid;

    /// <summary>A Line item without a Unit price (field error).</summary>
    public const string EstimateItemPriceRequired = EstimateItemErrorCodes.PriceRequired;

    /// <summary>A Line item Unit price below 0, above 999,999.99 or with more than 2 decimal places (field error).</summary>
    public const string EstimateItemPriceOutOfRange = EstimateItemErrorCodes.PriceOutOfRange;

    /// <summary>A Line item without a Type (field error).</summary>
    public const string EstimateItemTypeRequired = EstimateItemErrorCodes.TypeRequired;

    /// <summary>A Line item without the tax flag (field error).</summary>
    public const string EstimateItemTaxableRequired = EstimateItemErrorCodes.TaxableRequired;

    /// <summary>A Line item without a quantity (field error).</summary>
    public const string EstimateItemQuantityRequired = EstimateItemErrorCodes.QuantityRequired;

    /// <summary>A Line item quantity below 1 or above 999 (field error).</summary>
    public const string EstimateItemQuantityOutOfRange = EstimateItemErrorCodes.QuantityOutOfRange;

    // Invoice codes (Story 5.2) are produced by Application handlers; the strings are defined once, in InvoiceErrorCodes.

    /// <summary>A new Invoice on a Job that has an Estimate of any status (field error on <c>jobId</c>, Story 5.2).</summary>
    public const string InvoiceEstimateExists = InvoiceErrorCodes.EstimateExists;

    /// <summary>A new Invoice, or Add again, on a Job that already has an Invoice, or a second tap on the same Job (409, Stories 5.2 and 5.8).</summary>
    public const string InvoiceAlreadyExists = InvoiceErrorCodes.AlreadyExists;

    /// <summary>Add again of a Job's Invoice when the Job has no Estimate or its Estimate is not Approved (field error on <c>jobId</c>, Story 5.8).</summary>
    public const string InvoiceEstimateNotApproved = InvoiceErrorCodes.EstimateNotApproved;

    /// <summary>The Customer's link does not work: unknown token, deleted Invoice or an expired or missing link time on a Pending one (404, Story 5.9).</summary>
    public const string InvoiceLinkExpired = InvoiceErrorCodes.LinkExpired;

    /// <summary>The Customer's link opens a Canceled Invoice (410, Story 5.9).</summary>
    public const string InvoiceCanceled = InvoiceErrorCodes.Canceled;

    /// <summary>The Customer already answered the Invoice (Paid or Rejected), so it can't be paid again (409, Story 5.9); <c>answer</c> holds the saved answer.</summary>
    public const string InvoiceAlreadyAnswered = InvoiceErrorCodes.AlreadyAnswered;

    /// <summary>The comment of the Customer's rejection of an Invoice is missing or blank (field error on <c>comment</c>, Story 5.10).</summary>
    public const string InvoiceCommentRequired = InvoiceErrorCodes.CommentRequired;

    /// <summary>The comment of the Customer's rejection of an Invoice is over 1,000 characters, or its body over 16 KB (field error on <c>comment</c>, Story 5.10).</summary>
    public const string InvoiceCommentTooLong = InvoiceErrorCodes.CommentTooLong;

    /// <summary>A revise of an Invoice that is not Rejected: Pending, Paid or Canceled (field error on <c>id</c>, Story 5.11).</summary>
    public const string InvoiceNotRevisable = InvoiceErrorCodes.NotRevisable;

    // Expense codes (Story 6.1) are produced by Application handlers; the strings are defined once, in ExpenseErrorCodes.

    /// <summary>An Expense without a name, or with spaces only (field error on <c>name</c>).</summary>
    public const string ExpenseNameRequired = ExpenseErrorCodes.NameRequired;

    /// <summary>An Expense name with a line break (field error on <c>name</c>).</summary>
    public const string ExpenseNameOneLine = ExpenseErrorCodes.NameOneLine;

    /// <summary>An Expense name over 100 characters after trimming (field error on <c>name</c>).</summary>
    public const string ExpenseNameTooLong = ExpenseErrorCodes.NameTooLong;

    /// <summary>An Expense without an amount, or with 0, a negative amount, more than 999,999.99 or more than 2 decimal places (field error on <c>amount</c>).</summary>
    public const string ExpenseAmountOutOfRange = ExpenseErrorCodes.AmountOutOfRange;

    /// <summary>An Expense added to a Job that already has 20 (field error on <c>expenses</c>, Story 6.1).</summary>
    public const string ExpenseTooMany = ExpenseErrorCodes.TooMany;

    /// <summary>Every code above, published in the OpenAPI document.</summary>
    public static IReadOnlyList<string> All { get; } = typeof(ErrorCodes)
        .GetFields(BindingFlags.Public | BindingFlags.Static)
        .Where(field => field.IsLiteral)
        .Select(field => (string)field.GetRawConstantValue()!)
        .ToArray();
}