using ServiceProvider.Domain.Estimates;
using ServiceProvider.Domain.Invoices;
using ServiceProvider.Domain.Providers;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Domain.Tests.Invoices;

/// <summary>
/// The Customer's rejection (Story 5.10, Design Note 5.10/5.11-T1, decision 1): <see cref="Invoice.Reject"/> works on a Pending
/// Invoice only, sets Rejected, the day in the Provider's time zone and the trimmed comment, raises the version by 1 and returns the
/// <c>InvoiceRejected</c> event; a Paid, Rejected or Canceled Invoice refuses before the comment is looked at; Cancel keeps the
/// rejection and Move to Active (<see cref="Invoice.Reactivate"/>) clears it (decision 7).
/// </summary>
public sealed partial class InvoiceTests
{
    [Fact]
    public void Reject_makes_a_Pending_Invoice_Rejected_with_the_Providers_day_and_the_trimmed_comment_raises_the_version_and_returns_the_event()
    {
        var invoice = LinkedInvoice(InvoiceStatus.Pending);
        var link = (invoice.LinkToken, invoice.LinkExpiresAt);

        // 07:30 UTC on Dec 6 is 11:30 PM on Dec 5 in Los Angeles; in Tokyo it is already Dec 6.
        var rejection = invoice.Reject(" Too  high \n", LateEveningInLosAngeles, LosAngeles);

        Assert.Equal(
            (InvoiceStatus.Rejected, (DateOnly?)new DateOnly(2026, 12, 5), "Too  high", 1),
            (invoice.Status, invoice.RejectedOn, invoice.CustomerComment, invoice.Version));
        Assert.Equal(link, (invoice.LinkToken, invoice.LinkExpiresAt));
        Assert.Equal(
            (InvoiceEventType.InvoiceRejected, invoice.Id, invoice.ProviderId, LateEveningInLosAngeles, new DateOnly(2026, 12, 5), "Too  high"),
            (rejection.Type, rejection.InvoiceId, rejection.ProviderId, rejection.OccurredAt, rejection.On, rejection.Comment));
        Assert.Equal(7, rejection.Id.Version);
        Assert.Equal(((DateOnly?)null, (DateTimeOffset?)null, (PaymentMethod?)null), (invoice.PaidOn, invoice.PaidAt, invoice.PaymentMethod));
    }

    [Fact]
    public void Reject_gives_the_day_of_a_time_zone_where_it_is_already_tomorrow()
    {
        var invoice = NewPendingInvoice();

        var rejection = invoice.Reject("Too high", LateEveningInLosAngeles, "Asia/Tokyo");

        Assert.Equal((new DateOnly(2026, 12, 6), new DateOnly(2026, 12, 6)), (invoice.RejectedOn, rejection.On));
    }

    [Fact]
    public void Reject_keeps_a_comment_with_markup_as_plain_text_and_its_line_breaks()
    {
        var invoice = NewPendingInvoice();

        var rejection = invoice.Reject("<b>Too</b> high\r\nPlease fix", LateEveningInLosAngeles, LosAngeles);

        Assert.Equal("<b>Too</b> high\r\nPlease fix", invoice.CustomerComment);
        Assert.Equal("<b>Too</b> high\r\nPlease fix", rejection.Comment);
    }

    [Fact]
    public void Reject_takes_a_comment_of_exactly_1000_characters()
    {
        var invoice = NewPendingInvoice();
        var comment = new string('x', DocumentRules.CommentMaxLength);

        invoice.Reject($"  {comment}  ", LateEveningInLosAngeles, LosAngeles);

        Assert.Equal((InvoiceStatus.Rejected, comment), (invoice.Status, invoice.CustomerComment));
    }

    [Theory]
    [InlineData(InvoiceStatus.Paid, InvoiceRule.AlreadyAnswered)]
    [InlineData(InvoiceStatus.Rejected, InvoiceRule.AlreadyAnswered)]
    [InlineData(InvoiceStatus.Canceled, InvoiceRule.NotPending)]
    public void Reject_refuses_an_Invoice_that_is_not_Pending_and_changes_nothing(InvoiceStatus status, InvoiceRule rule)
    {
        var invoice = LinkedInvoice(status);
        var before = Everything(invoice) + RejectionOf(invoice);

        var exception = Assert.Throws<InvoiceRuleException>(() => invoice.Reject("Too high", LateEveningInLosAngeles, LosAngeles));

        Assert.Equal(rule, exception.Rule);
        Assert.Equal(before, Everything(invoice) + RejectionOf(invoice));
    }

    [Theory]
    [InlineData(InvoiceStatus.Paid, InvoiceRule.AlreadyAnswered)]
    [InlineData(InvoiceStatus.Canceled, InvoiceRule.NotPending)]
    public void The_state_is_checked_before_the_comment(InvoiceStatus status, InvoiceRule rule)
    {
        var invoice = LinkedInvoice(status);

        var exception = Assert.Throws<InvoiceRuleException>(() => invoice.Reject("   ", LateEveningInLosAngeles, LosAngeles));

        Assert.Equal(rule, exception.Rule);
    }

    [Fact]
    public void A_second_Reject_is_refused_as_already_answered_and_keeps_the_first_comment()
    {
        var invoice = NewPendingInvoice();
        invoice.Reject("First", LateEveningInLosAngeles, LosAngeles);

        var exception = Assert.Throws<InvoiceRuleException>(() => invoice.Reject("Second", LateEveningInLosAngeles.AddDays(1), LosAngeles));

        Assert.Equal(InvoiceRule.AlreadyAnswered, exception.Rule);
        Assert.Equal(("First", 1), (invoice.CustomerComment, invoice.Version));
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   \r\n  ")]
    [InlineData("1001")]
    public void Reject_refuses_a_missing_blank_or_too_long_comment_and_changes_nothing(string? comment)
    {
        var invoice = NewPendingInvoice();
        if (comment == "1001")
        {
            comment = new string('x', DocumentRules.CommentMaxLength + 1);
        }

        var before = Everything(invoice) + RejectionOf(invoice);

        var thrown = Record.Exception(() => invoice.Reject(comment, LateEveningInLosAngeles, LosAngeles));

        // The exact type, so a throw for another reason (a stub) fails the test.
        Assert.NotNull(thrown);
        Assert.Equal(typeof(ArgumentException), thrown.GetType());
        Assert.Equal(before, Everything(invoice) + RejectionOf(invoice));
    }

    [Fact]
    public void Cancel_keeps_the_rejection_and_Reactivate_clears_it_and_the_Invoice_comes_back_Pending_with_the_link_stopped()
    {
        var invoice = LinkedInvoice(InvoiceStatus.Pending);
        var token = invoice.LinkToken;
        invoice.Reject("Too high", LateEveningInLosAngeles, LosAngeles);

        invoice.Cancel(TestDocumentDetails.Any);

        Assert.Equal(
            (InvoiceStatus.Canceled, (DateOnly?)new DateOnly(2026, 12, 5), "Too high", (DateTimeOffset?)null, token, 2),
            (invoice.Status, invoice.RejectedOn, invoice.CustomerComment, invoice.LinkExpiresAt, invoice.LinkToken, invoice.Version));

        invoice.Reactivate();

        Assert.Equal(
            (InvoiceStatus.Pending, (DateOnly?)null, (string?)null, (DateTimeOffset?)null, token, 3),
            (invoice.Status, invoice.RejectedOn, invoice.CustomerComment, invoice.LinkExpiresAt, invoice.LinkToken, invoice.Version));
    }

    [Fact]
    public void Reactivate_of_a_Canceled_Invoice_that_was_never_rejected_leaves_the_rejection_empty()
    {
        var invoice = LinkedInvoice(InvoiceStatus.Pending);
        invoice.Cancel(TestDocumentDetails.Any);

        invoice.Reactivate();

        Assert.Equal((InvoiceStatus.Pending, (DateOnly?)null, (string?)null), (invoice.Status, invoice.RejectedOn, invoice.CustomerComment));
    }

    // The rejection an Invoice holds, for a refusal that must change nothing.
    private static string RejectionOf(Invoice invoice) => $"{invoice.RejectedOn}|{invoice.CustomerComment}|{invoice.PaidOn}";
}