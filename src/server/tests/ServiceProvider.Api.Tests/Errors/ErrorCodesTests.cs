using System.Reflection;
using System.Text.RegularExpressions;

using ServiceProvider.Api.Errors;
using ServiceProvider.Application.Auth;
using ServiceProvider.Application.CatalogItems;
using ServiceProvider.Application.Estimates;
using ServiceProvider.Application.Invoices;
using ServiceProvider.Application.Jobs;
using ServiceProvider.Application.Providers;

namespace ServiceProvider.Api.Tests.Errors;

public sealed partial class ErrorCodesTests
{
    [Fact]
    public void Codes_are_unique_and_follow_snake_case_area_dot_name_format()
    {
        var codes = ErrorCodes.All;

        Assert.NotEmpty(codes);
        Assert.Equal(codes.Count, codes.Distinct(StringComparer.Ordinal).Count());
        Assert.All(codes, code => Assert.Matches(CodeFormat(), code));
    }

    [Fact]
    public void All_lists_every_declared_code()
    {
        Assert.Contains(ErrorCodes.Unexpected, ErrorCodes.All);
        Assert.Contains(ErrorCodes.InvalidCredentials, ErrorCodes.All);
        Assert.Contains(ErrorCodes.ValidationFailed, ErrorCodes.All);
        Assert.Contains(ErrorCodes.RateLimitExceeded, ErrorCodes.All);
        Assert.Contains(ErrorCodes.NotFound, ErrorCodes.All);
        Assert.Contains(ErrorCodes.ChangedElsewhere, ErrorCodes.All);
    }

    [Fact]
    public void Every_auth_code_from_Application_is_published()
    {
        var authCodes = CodesOf(typeof(AuthErrorCodes));

        Assert.NotEmpty(authCodes);
        Assert.All(authCodes, code => Assert.Contains(code, ErrorCodes.All));
    }

    [Fact]
    public void Every_catalog_item_code_from_Application_is_published()
    {
        var catalogItemCodes = CodesOf(typeof(CatalogItemErrorCodes));

        Assert.Equal(7, catalogItemCodes.Length);
        Assert.All(catalogItemCodes, code => Assert.Contains(code, ErrorCodes.All));
    }

    [Fact]
    public void Every_job_and_visit_code_from_Application_is_published()
    {
        var jobCodes = CodesOf(typeof(JobErrorCodes));

        Assert.Equal(24, jobCodes.Length);
        Assert.All(jobCodes, code => Assert.Contains(code, ErrorCodes.All));
    }

    [Fact]
    public void The_Visit_date_and_lock_codes_are_published_with_their_public_strings()
    {
        Assert.Equal("visit.date_in_past", ErrorCodes.VisitDateInPast);
        Assert.Equal("visit.past_locked", ErrorCodes.VisitPastLocked);
        Assert.Equal(JobErrorCodes.VisitDateInPast, ErrorCodes.VisitDateInPast);
        Assert.Equal(JobErrorCodes.VisitPastLocked, ErrorCodes.VisitPastLocked);
        Assert.Contains(ErrorCodes.VisitDateInPast, ErrorCodes.All);
        Assert.Contains(ErrorCodes.VisitPastLocked, ErrorCodes.All);
    }

    [Fact]
    public void The_Job_status_and_lock_codes_are_published_with_their_public_strings()
    {
        Assert.Equal("job.completed_locked", ErrorCodes.JobCompletedLocked);
        Assert.Equal("job.already_canceled", ErrorCodes.JobAlreadyCanceled);
        Assert.Equal("job.not_canceled", ErrorCodes.JobNotCanceled);
        Assert.Equal("job.locked", ErrorCodes.JobLocked);
        Assert.Equal(JobErrorCodes.CompletedLocked, ErrorCodes.JobCompletedLocked);
        Assert.Equal(JobErrorCodes.AlreadyCanceled, ErrorCodes.JobAlreadyCanceled);
        Assert.Equal(JobErrorCodes.NotCanceled, ErrorCodes.JobNotCanceled);
        Assert.Equal(JobErrorCodes.JobLocked, ErrorCodes.JobLocked);
        Assert.Contains(ErrorCodes.JobCompletedLocked, ErrorCodes.All);
        Assert.Contains(ErrorCodes.JobAlreadyCanceled, ErrorCodes.All);
        Assert.Contains(ErrorCodes.JobNotCanceled, ErrorCodes.All);
        Assert.Contains(ErrorCodes.JobLocked, ErrorCodes.All);
    }

    [Fact]
    public void Every_Estimate_code_from_Application_is_published()
    {
        var estimateCodes = CodesOf(typeof(EstimateErrorCodes));

        Assert.NotEmpty(estimateCodes);
        Assert.All(estimateCodes, code => Assert.Contains(code, ErrorCodes.All));
        Assert.Equal("estimate.items_required", ErrorCodes.EstimateItemsRequired);
        Assert.Equal("estimate.already_exists", ErrorCodes.EstimateAlreadyExists);
        Assert.Equal("estimate.too_many_items", ErrorCodes.EstimateTooManyItems);
        Assert.Equal("estimate.tax_rate_required", EstimateErrorCodes.TaxRateRequired);
        Assert.Contains("estimate.tax_rate_required", ErrorCodes.All);
        Assert.Equal("estimate.tax_rate_required", ErrorCodes.EstimateTaxRateRequired);
        Assert.Equal(EstimateErrorCodes.TaxRateRequired, ErrorCodes.EstimateTaxRateRequired);
        Assert.Equal(EstimateErrorCodes.ItemsRequired, ErrorCodes.EstimateItemsRequired);
        Assert.Equal(EstimateErrorCodes.AlreadyExists, ErrorCodes.EstimateAlreadyExists);
        Assert.Equal(EstimateErrorCodes.TooManyItems, ErrorCodes.EstimateTooManyItems);
        Assert.Equal("estimate.not_draft", EstimateErrorCodes.NotDraft);
        Assert.Contains("estimate.not_draft", ErrorCodes.All);
        Assert.Equal(EstimateErrorCodes.NotDraft, ErrorCodes.EstimateNotDraft);
        Assert.Equal("estimate.not_revisable", EstimateErrorCodes.NotRevisable);
        Assert.Contains("estimate.not_revisable", ErrorCodes.All);
        Assert.Equal(EstimateErrorCodes.NotRevisable, ErrorCodes.EstimateNotRevisable);
        Assert.Equal("estimate.invoiced", EstimateErrorCodes.Invoiced);
        Assert.Contains("estimate.invoiced", ErrorCodes.All);
        Assert.Equal(EstimateErrorCodes.Invoiced, ErrorCodes.EstimateInvoiced);
    }

    [Fact]
    public void Every_Invoice_code_from_Application_is_published_with_its_public_string()
    {
        var invoiceCodes = CodesOf(typeof(InvoiceErrorCodes));

        Assert.Equal(10, invoiceCodes.Length);
        Assert.All(invoiceCodes, code => Assert.Contains(code, ErrorCodes.All));
        Assert.Equal("invoice.estimate_exists", ErrorCodes.InvoiceEstimateExists);
        Assert.Equal("invoice.already_exists", ErrorCodes.InvoiceAlreadyExists);
        Assert.Equal("invoice.not_pending", ErrorCodes.InvoiceNotPending);
        Assert.Equal("invoice.link_expired", ErrorCodes.InvoiceLinkExpired);
        Assert.Equal("invoice.canceled", ErrorCodes.InvoiceCanceled);
        Assert.Equal("invoice.already_answered", ErrorCodes.InvoiceAlreadyAnswered);
        Assert.Equal("invoice.estimate_not_approved", ErrorCodes.InvoiceEstimateNotApproved);
        Assert.Equal("invoice.comment_required", ErrorCodes.InvoiceCommentRequired);
        Assert.Equal("invoice.comment_too_long", ErrorCodes.InvoiceCommentTooLong);
        Assert.Equal("invoice.not_revisable", ErrorCodes.InvoiceNotRevisable);
        Assert.Equal(InvoiceErrorCodes.EstimateExists, ErrorCodes.InvoiceEstimateExists);
        Assert.Equal(InvoiceErrorCodes.AlreadyExists, ErrorCodes.InvoiceAlreadyExists);
        Assert.Equal(InvoiceErrorCodes.NotPending, ErrorCodes.InvoiceNotPending);
        Assert.Equal(InvoiceErrorCodes.EstimateNotApproved, ErrorCodes.InvoiceEstimateNotApproved);
        Assert.Equal(InvoiceErrorCodes.LinkExpired, ErrorCodes.InvoiceLinkExpired);
        Assert.Equal(InvoiceErrorCodes.Canceled, ErrorCodes.InvoiceCanceled);
        Assert.Equal(InvoiceErrorCodes.AlreadyAnswered, ErrorCodes.InvoiceAlreadyAnswered);
        Assert.Equal(InvoiceErrorCodes.CommentRequired, ErrorCodes.InvoiceCommentRequired);
        Assert.Equal(InvoiceErrorCodes.CommentTooLong, ErrorCodes.InvoiceCommentTooLong);
        Assert.Equal(InvoiceErrorCodes.NotRevisable, ErrorCodes.InvoiceNotRevisable);
    }

    [Fact]
    public void The_Job_invoice_code_is_published_with_its_public_string()
    {
        Assert.Equal("job.invoiced", ErrorCodes.JobInvoiced);
        Assert.Equal(JobErrorCodes.Invoiced, ErrorCodes.JobInvoiced);
        Assert.Contains(ErrorCodes.JobInvoiced, ErrorCodes.All);
    }

    [Fact]
    public void Every_Estimate_item_field_code_from_Application_is_published()
    {
        var itemCodes = CodesOf(typeof(EstimateItemErrorCodes));

        Assert.NotEmpty(itemCodes);
        Assert.All(itemCodes, code => Assert.Contains(code, ErrorCodes.All));
        Assert.Equal(EstimateItemErrorCodes.NameRequired, ErrorCodes.EstimateItemNameRequired);
        Assert.Equal(EstimateItemErrorCodes.NameTooLong, ErrorCodes.EstimateItemNameTooLong);
        Assert.Equal(EstimateItemErrorCodes.NameInvalid, ErrorCodes.EstimateItemNameInvalid);
        Assert.Equal(EstimateItemErrorCodes.PriceRequired, ErrorCodes.EstimateItemPriceRequired);
        Assert.Equal(EstimateItemErrorCodes.PriceOutOfRange, ErrorCodes.EstimateItemPriceOutOfRange);
        Assert.Equal(EstimateItemErrorCodes.TypeRequired, ErrorCodes.EstimateItemTypeRequired);
        Assert.Equal(EstimateItemErrorCodes.TaxableRequired, ErrorCodes.EstimateItemTaxableRequired);
        Assert.Equal(EstimateItemErrorCodes.QuantityRequired, ErrorCodes.EstimateItemQuantityRequired);
        Assert.Equal(EstimateItemErrorCodes.QuantityOutOfRange, ErrorCodes.EstimateItemQuantityOutOfRange);
    }

    [Fact]
    public void The_Job_delete_guard_code_is_published_with_its_public_string()
    {
        Assert.Equal("job.cannot_be_deleted", ErrorCodes.JobCannotBeDeleted);
        Assert.Equal(JobErrorCodes.CannotBeDeleted, ErrorCodes.JobCannotBeDeleted);
        Assert.Contains(ErrorCodes.JobCannotBeDeleted, ErrorCodes.All);
    }

    [Fact]
    public void Every_profile_code_from_Application_is_published()
    {
        var profileCodes = CodesOf(typeof(ProfileErrorCodes));

        Assert.NotEmpty(profileCodes);
        Assert.All(profileCodes, code => Assert.Contains(code, ErrorCodes.All));
    }

    [Fact]
    public void The_logo_codes_are_published_with_their_public_strings()
    {
        Assert.Equal("profile.logo_type_invalid", ErrorCodes.LogoTypeInvalid);
        Assert.Equal("profile.logo_too_large", ErrorCodes.LogoTooLarge);
        Assert.Contains(ErrorCodes.LogoTypeInvalid, ErrorCodes.All);
        Assert.Contains(ErrorCodes.LogoTooLarge, ErrorCodes.All);
    }

    [Fact]
    public void The_profile_email_code_is_published_next_to_the_sign_in_email_code()
    {
        Assert.Equal("profile.email_invalid", ErrorCodes.ProfileEmailInvalid);
        Assert.Contains(ErrorCodes.ProfileEmailInvalid, ErrorCodes.All);
        Assert.NotEqual(ErrorCodes.EmailInvalid, ErrorCodes.ProfileEmailInvalid);
    }

    [Fact]
    public void The_tax_and_time_zone_codes_are_published_with_their_public_strings()
    {
        Assert.Equal("profile.tax_rate_required", ErrorCodes.TaxRateRequired);
        Assert.Equal("profile.tax_rate_invalid", ErrorCodes.TaxRateInvalid);
        Assert.Equal("profile.tax_name_required", ErrorCodes.TaxNameRequired);
        Assert.Equal("profile.tax_name_invalid", ErrorCodes.TaxNameInvalid);
        Assert.Equal("profile.time_zone_invalid", ErrorCodes.TimeZoneInvalid);
        Assert.All(
            new[] { ErrorCodes.TaxRateRequired, ErrorCodes.TaxRateInvalid, ErrorCodes.TaxNameRequired, ErrorCodes.TaxNameInvalid, ErrorCodes.TimeZoneInvalid },
            code => Assert.Contains(code, ErrorCodes.All));
    }

    [Fact]
    public void Profile_codes_match_the_one_line_address_rules()
    {
        Assert.Contains("profile.business_name_required", ErrorCodes.All);
        Assert.Contains("profile.business_name_invalid", ErrorCodes.All);
        Assert.Contains("profile.address_invalid", ErrorCodes.All);
        Assert.DoesNotContain("profile.state_invalid", ErrorCodes.All);
        Assert.DoesNotContain("profile.zip_invalid", ErrorCodes.All);
    }

    private static string[] CodesOf(Type codes) =>
        [
            .. codes
                .GetFields(BindingFlags.Public | BindingFlags.Static)
                .Where(field => field.IsLiteral)
                .Select(field => (string)field.GetRawConstantValue()!),
        ];

    // snake_case on both sides of the dot, e.g. "rate_limit.exceeded".
    [GeneratedRegex(@"^[a-z]+(_[a-z]+)*\.[a-z]+(_[a-z]+)*$")]
    private static partial Regex CodeFormat();
}