using ServiceProvider.Domain.Estimates;
using ServiceProvider.Domain.Invoices;
using ServiceProvider.Domain.Providers;

namespace ServiceProvider.Domain.Tests.Invoices;

/// <summary>
/// Revise of a Rejected Invoice (Story 5.11, Design Note 5.10/5.11-T1, decision 3): <see cref="Invoice.Revise"/> replaces the Line
/// items as an edit does, with the Provider's current tax, makes the Invoice Pending, clears <c>RejectedOn</c>, keeps the comment and
/// the token, sets the link to now + 7 days and raises the version by 1; any other status is refused first and nothing changes.
/// </summary>
public sealed partial class InvoiceTests
{
    [Fact]
    public void Revise_replaces_the_items_works_out_the_totals_goes_back_to_Pending_and_keeps_the_comment_the_token_the_number_and_the_day()
    {
        var (provider, invoice) = RejectedInvoice();
        var oldIds = invoice.Items.Select(item => item.Id).ToList();
        var kept = KeptByRevise(invoice);
        var token = invoice.LinkToken;

        invoice.Revise(provider, Edited, [Labor with { Quantity = 2 }, Valve with { Quantity = 1 }]);

        Assert.Equal(
            ["Labor|80.50|Service|NotTaxable|2|0", "Valve|45.00|Material|Taxable|1|1"],
            invoice.Items.Select(item => FormattableString.Invariant($"{item.Name}|{item.UnitPrice}|{item.Type}|{item.TaxStatus}|{item.Quantity}|{item.Position}")));
        Assert.Empty(invoice.Items.Select(item => item.Id).Intersect(oldIds));
        Assert.All(invoice.Items, item => Assert.Equal(invoice.Id, item.InvoiceId));
        Assert.Equal(
            ("Sales tax", 8.875m, 206.00m, 3.99m, 209.99m),
            (invoice.TaxName, invoice.TaxRate, invoice.Subtotal, invoice.Tax, invoice.Total));
        Assert.Equal(
            (InvoiceStatus.Pending, (DateOnly?)null, "Too high", token, (DateTimeOffset?)Edited.AddDays(7), 2),
            (invoice.Status, invoice.RejectedOn, invoice.CustomerComment, invoice.LinkToken, invoice.LinkExpiresAt, invoice.Version));
        Assert.Equal(kept, KeptByRevise(invoice));
    }

    [Fact]
    public void Revise_takes_the_tax_from_the_Providers_current_Settings()
    {
        var (provider, invoice) = RejectedInvoice();
        provider.UpdateTaxAndTimeZone(TaxSettings.Create("State tax", 9m), LosAngeles);

        invoice.Revise(provider, Edited, [Valve]);

        Assert.Equal(
            ("State tax", 9m, 90.00m, 8.10m, 98.10m),
            (invoice.TaxName, invoice.TaxRate, invoice.Subtotal, invoice.Tax, invoice.Total));
    }

    [Fact]
    public void Revise_with_the_same_items_is_allowed_and_still_goes_back_to_Pending()
    {
        var (provider, invoice) = RejectedInvoice();
        var same = invoice.Items.Select(item => new EstimateLineItemInput(item.Name, item.UnitPrice, item.Type, item.TaxStatus, item.Quantity)).ToList();
        var totals = (invoice.Subtotal, invoice.Tax, invoice.Total);

        invoice.Revise(provider, Edited, same);

        Assert.Equal((InvoiceStatus.Pending, 2, totals), (invoice.Status, invoice.Version, (invoice.Subtotal, invoice.Tax, invoice.Total)));
    }

    [Fact]
    public void Revise_gives_a_new_7_days_even_while_the_old_link_still_works()
    {
        var (provider, invoice) = RejectedInvoice();
        Assert.True(DocumentRules.IsLinkWorking(invoice.LinkExpiresAt, Edited));

        invoice.Revise(provider, Edited, [Valve]);

        Assert.Equal(Edited.AddDays(7), invoice.LinkExpiresAt);
    }

    [Fact]
    public void Revise_brings_an_expired_link_back_with_the_same_token()
    {
        var (provider, invoice) = RejectedInvoice();
        var token = invoice.LinkToken;
        var longAfter = GeneratedAt.AddDays(30);

        invoice.Revise(provider, longAfter, [Valve]);

        Assert.Equal((token, (DateTimeOffset?)longAfter.AddDays(7)), (invoice.LinkToken, invoice.LinkExpiresAt));
    }

    [Fact]
    public void Revise_makes_a_token_when_there_is_none_so_a_link_time_never_exists_without_one()
    {
        var (provider, invoice) = RejectedInvoice();
        typeof(Invoice).GetProperty(nameof(Invoice.LinkToken))!.SetValue(invoice, null);

        invoice.Revise(provider, Edited, [Valve]);

        Assert.Matches("^[A-Za-z0-9_-]{22}$", invoice.LinkToken);
        Assert.NotNull(invoice.LinkExpiresAt);
    }

    [Fact]
    public void A_second_Reject_after_a_Revise_replaces_the_comment_and_the_day()
    {
        var (provider, invoice) = RejectedInvoice();
        invoice.Revise(provider, Edited, [Valve]);

        var rejection = invoice.Reject("Still too high", Edited.AddHours(1), LosAngeles);

        Assert.Equal(
            (InvoiceStatus.Rejected, (DateOnly?)new DateOnly(2026, 12, 9), "Still too high", 3),
            (invoice.Status, invoice.RejectedOn, invoice.CustomerComment, invoice.Version));
        Assert.Equal("Still too high", rejection.Comment);
    }

    [Theory]
    [InlineData(InvoiceStatus.Pending)]
    [InlineData(InvoiceStatus.Paid)]
    [InlineData(InvoiceStatus.Canceled)]
    public void Revise_of_an_Invoice_that_is_not_Rejected_is_refused_and_changes_nothing(InvoiceStatus status)
    {
        var (provider, invoice) = PendingInvoiceWithLink();
        typeof(Invoice).GetProperty(nameof(Invoice.Status))!.SetValue(invoice, status);
        var before = Everything(invoice) + RejectionOf(invoice);

        var exception = Assert.Throws<InvoiceRuleException>(() => invoice.Revise(provider, Edited, [Labor]));

        Assert.Equal(InvoiceRule.NotRevisable, exception.Rule);
        Assert.Equal(before, Everything(invoice) + RejectionOf(invoice));
    }

    [Fact]
    public void The_state_is_checked_before_the_items()
    {
        var (provider, invoice) = PendingInvoiceWithLink();

        var exception = Assert.Throws<InvoiceRuleException>(() => invoice.Revise(provider, Edited, []));

        Assert.Equal(InvoiceRule.NotRevisable, exception.Rule);
    }

    [Fact]
    public void GuardRevisable_passes_a_Rejected_Invoice_and_refuses_every_other_status()
    {
        var (_, rejected) = RejectedInvoice();
        rejected.GuardRevisable();

        foreach (var status in new[] { InvoiceStatus.Pending, InvoiceStatus.Paid, InvoiceStatus.Canceled })
        {
            var invoice = LinkedInvoice(status);

            var exception = Assert.Throws<InvoiceRuleException>(invoice.GuardRevisable);

            Assert.Equal(InvoiceRule.NotRevisable, exception.Rule);
        }
    }

    public static TheoryData<string> ReviseRefusals => new() { "no items", "too many items", "bad quantity", "taxable with no rate", "another Provider" };

    [Theory]
    [MemberData(nameof(ReviseRefusals))]
    public void A_refused_Revise_throws_and_changes_nothing(string refusal)
    {
        var (provider, invoice) = RejectedInvoice();
        IReadOnlyList<EstimateLineItemInput> items = [Valve];
        switch (refusal)
        {
            case "no items":
                items = [];
                break;
            case "too many items":
                items = [.. Enumerable.Repeat(Valve, EstimateRules.MaxItems + 1)];
                break;
            case "bad quantity":
                items = [Valve with { Quantity = 0 }];
                break;
            case "taxable with no rate":
                provider.UpdateTaxAndTimeZone(TaxSettings.Create(null, 0m), LosAngeles);
                break;
            case "another Provider":
                provider = Provider.Create(Guid.NewGuid(), Created, LosAngeles);
                provider.UpdateTaxAndTimeZone(TaxSettings.Create("Sales tax", 8.875m), LosAngeles);
                break;
        }

        var before = Everything(invoice) + RejectionOf(invoice);

        var thrown = Record.Exception(() => invoice.Revise(provider, Edited, items));

        // The exact type, so a throw for another reason (a stub, a null) fails the test.
        Assert.NotNull(thrown);
        Assert.Equal(typeof(ArgumentException), thrown.GetType());
        Assert.Equal(before, Everything(invoice) + RejectionOf(invoice));
    }

    // A Pending Invoice with a working link, rejected by the Customer.
    private static (Provider Provider, Invoice Invoice) RejectedInvoice()
    {
        var (provider, invoice) = PendingInvoiceWithLink();
        invoice.Reject("Too high", LateEveningInLosAngeles.AddDays(1), LosAngeles);
        return (provider, invoice);
    }

    // What a Revise keeps: the number, the day, the Customer and Job copies, the owner and the token.
    private static string KeptByRevise(Invoice invoice) =>
        string.Join("|", invoice.Id, invoice.ProviderId, invoice.JobId, invoice.Number, invoice.CreatedOn, invoice.CustomerName, invoice.CustomerPhone, invoice.Address, invoice.LinkToken);
}