using ServiceProvider.Domain.Invoices;

namespace ServiceProvider.Domain.Tests.Invoices;

/// <summary>
/// Generate link of an Invoice (Story 5.3, Design Note 5.3-T1), the twin of the Estimate's (4.6-T1): a Pending Invoice only; the
/// token is made once and kept; the time is now + 7 days; nothing changes while the link works; the number, the status, the Line
/// items and the version never change.
/// </summary>
public sealed partial class InvoiceTests
{
    private static readonly DateTimeOffset GeneratedAt = new(2026, 12, 8, 15, 0, 0, TimeSpan.Zero);

    [Fact]
    public void A_new_Invoice_has_no_link_and_GenerateLink_on_it_sets_a_22_character_URL_safe_token_and_now_plus_7_days()
    {
        var invoice = NewPendingInvoice();
        Assert.Equal((null, null), (invoice.LinkToken, invoice.LinkExpiresAt));
        var before = Unchanging(invoice);

        Assert.True(invoice.GenerateLink(GeneratedAt));

        Assert.Matches("^[A-Za-z0-9_-]{22}$", invoice.LinkToken);
        Assert.Equal(GeneratedAt.AddDays(7), invoice.LinkExpiresAt);
        Assert.Equal(before, Unchanging(invoice));
    }

    [Fact]
    public void Two_Invoices_get_different_tokens()
    {
        var first = NewPendingInvoice();
        var second = NewPendingInvoice();

        first.GenerateLink(GeneratedAt);
        second.GenerateLink(GeneratedAt);

        Assert.NotEqual(first.LinkToken, second.LinkToken);
    }

    [Theory]
    [InlineData(1)]
    [InlineData((7 * 24 * 60) - 1)]
    public void GenerateLink_again_while_the_link_works_changes_nothing(int minutesLater)
    {
        var invoice = NewPendingInvoice();
        invoice.GenerateLink(GeneratedAt);
        var link = (invoice.LinkToken, invoice.LinkExpiresAt);

        Assert.False(invoice.GenerateLink(GeneratedAt.AddMinutes(minutesLater)));

        Assert.Equal(link, (invoice.LinkToken, invoice.LinkExpiresAt));
    }

    [Theory]
    [InlineData(0)]
    [InlineData(60)]
    public void GenerateLink_after_7_days_keeps_the_token_and_starts_a_new_7_days_from_now(int minutesAfterExpiry)
    {
        var invoice = NewPendingInvoice();
        invoice.GenerateLink(GeneratedAt);
        var token = invoice.LinkToken;
        var before = Unchanging(invoice);
        var later = GeneratedAt.AddDays(7).AddMinutes(minutesAfterExpiry);

        Assert.True(invoice.GenerateLink(later));

        Assert.Equal((token, later.AddDays(7)), (invoice.LinkToken, invoice.LinkExpiresAt));
        Assert.Equal(before, Unchanging(invoice));
    }

    // Move to Active (5.4-T1) will leave the token without a time.
    [Fact]
    public void GenerateLink_of_a_token_without_a_time_keeps_the_token_and_starts_7_days_from_now()
    {
        var invoice = NewPendingInvoice();
        invoice.GenerateLink(GeneratedAt);
        var token = invoice.LinkToken;
        typeof(Invoice).GetProperty(nameof(Invoice.LinkExpiresAt))!.SetValue(invoice, null);

        Assert.True(invoice.GenerateLink(GeneratedAt.AddHours(1)));

        Assert.Equal((token, GeneratedAt.AddHours(1).AddDays(7)), (invoice.LinkToken, invoice.LinkExpiresAt));
    }

    [Theory]
    [InlineData(InvoiceStatus.Rejected)]
    [InlineData(InvoiceStatus.Paid)]
    [InlineData(InvoiceStatus.Canceled)]
    public void GenerateLink_on_an_Invoice_that_is_not_Pending_breaks_the_not_Pending_rule_and_changes_nothing(InvoiceStatus status)
    {
        var invoice = NewPendingInvoice();
        typeof(Invoice).GetProperty(nameof(Invoice.Status))!.SetValue(invoice, status);
        var before = Unchanging(invoice);

        var exception = Assert.Throws<InvoiceRuleException>(() => invoice.GenerateLink(GeneratedAt));

        Assert.Equal(InvoiceRule.NotPending, exception.Rule);
        Assert.Equal((null, null), (invoice.LinkToken, invoice.LinkExpiresAt));
        Assert.Equal(before, Unchanging(invoice));
    }

    // The Pending check runs before the working-link check: a Canceled Invoice whose link still works is refused, not answered
    // with the link it has.
    [Fact]
    public void GenerateLink_on_a_Canceled_Invoice_whose_link_still_works_breaks_the_not_Pending_rule_and_changes_nothing()
    {
        var invoice = NewPendingInvoice();
        invoice.GenerateLink(GeneratedAt);
        typeof(Invoice).GetProperty(nameof(Invoice.Status))!.SetValue(invoice, InvoiceStatus.Canceled);
        var link = (invoice.LinkToken, invoice.LinkExpiresAt);
        var before = Unchanging(invoice);

        var exception = Assert.Throws<InvoiceRuleException>(() => invoice.GenerateLink(GeneratedAt.AddMinutes(1)));

        Assert.Equal(InvoiceRule.NotPending, exception.Rule);
        Assert.Equal(link, (invoice.LinkToken, invoice.LinkExpiresAt));
        Assert.Equal(before, Unchanging(invoice));
    }

    private static Invoice NewPendingInvoice()
    {
        var (provider, job, estimate) = Approved();
        return Invoice.CreateFromEstimate(provider, job, estimate, LateEveningInLosAngeles);
    }

    // What Generate link must never change: the number, the status, the version and the Line items.
    private static (string Number, InvoiceStatus Status, int Version, string Items) Unchanging(Invoice invoice) =>
        (invoice.Number, invoice.Status, invoice.Version, string.Join(",", invoice.Items.Select(item => $"{item.Id}:{item.Name}:{item.Quantity}")));
}