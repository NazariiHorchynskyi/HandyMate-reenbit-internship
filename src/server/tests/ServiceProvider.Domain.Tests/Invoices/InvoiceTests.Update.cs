using ServiceProvider.Domain.CatalogItems;
using ServiceProvider.Domain.Estimates;
using ServiceProvider.Domain.Invoices;
using ServiceProvider.Domain.Providers;

namespace ServiceProvider.Domain.Tests.Invoices;

/// <summary>
/// Edit of a Pending Invoice (Story 5.7, Design Note 5.7/5.8-T1): <see cref="Invoice.Update"/> replaces the Line items, works out
/// the money again with the Provider's current Tax settings (as an Estimate's edit) and raises the version by 1; the number, the
/// day, the Customer copies, the Job and the link stay. Any other status is refused and nothing changes. An Invoice made again
/// from the approved Estimate (Story 5.8) is dated the day it is made.
/// </summary>
public sealed partial class InvoiceTests
{
    private static readonly DateTimeOffset Edited = new(2026, 12, 9, 18, 0, 0, TimeSpan.Zero);

    [Fact]
    public void Update_on_a_Pending_Invoice_replaces_the_items_works_out_the_totals_raises_the_version_and_keeps_the_rest()
    {
        var (provider, invoice) = PendingInvoiceWithLink();
        var oldIds = invoice.Items.Select(item => item.Id).ToList();
        var kept = Kept(invoice);

        invoice.Update(provider, Edited, [Labor with { Quantity = 2 }, Valve with { Quantity = 1 }]);

        Assert.Equal(
            ["Labor|80.50|Service|NotTaxable|2|0", "Valve|45.00|Material|Taxable|1|1"],
            invoice.Items.Select(item => FormattableString.Invariant($"{item.Name}|{item.UnitPrice}|{item.Type}|{item.TaxStatus}|{item.Quantity}|{item.Position}")));
        Assert.Empty(invoice.Items.Select(item => item.Id).Intersect(oldIds));
        Assert.All(invoice.Items, item => Assert.Equal(invoice.Id, item.InvoiceId));

        // 161.00 + 45.00; the tax is 8.875% of the Taxable 45.00 = 3.99375, rounded half-up to 3.99.
        Assert.Equal(
            ("Sales tax", 8.875m, 206.00m, 3.99m, 209.99m),
            (invoice.TaxName, invoice.TaxRate, invoice.Subtotal, invoice.Tax, invoice.Total));
        Assert.Equal((InvoiceStatus.Pending, 1), (invoice.Status, invoice.Version));
        Assert.Equal(kept, Kept(invoice));
    }

    [Fact]
    public void Update_takes_the_tax_from_the_Providers_current_Settings()
    {
        var (provider, invoice) = PendingInvoiceWithLink();
        provider.UpdateTaxAndTimeZone(TaxSettings.Create("State tax", 9m), LosAngeles);

        invoice.Update(provider, Edited, [Valve]);

        // 90.00 with 9% = 8.10.
        Assert.Equal(
            ("State tax", 9m, 90.00m, 8.10m, 98.10m),
            (invoice.TaxName, invoice.TaxRate, invoice.Subtotal, invoice.Tax, invoice.Total));
    }

    [Fact]
    public void Update_with_no_Taxable_item_clears_the_tax()
    {
        var (provider, invoice) = PendingInvoiceWithLink();

        invoice.Update(provider, Edited, [Labor]);

        Assert.Equal(
            ((string?)null, (decimal?)null, 80.50m, (decimal?)null, 80.50m),
            (invoice.TaxName, invoice.TaxRate, invoice.Subtotal, invoice.Tax, invoice.Total));
    }

    [Theory]
    [InlineData(InvoiceStatus.Rejected)]
    [InlineData(InvoiceStatus.Paid)]
    [InlineData(InvoiceStatus.Canceled)]
    public void Update_of_an_Invoice_that_is_not_Pending_is_refused_and_changes_nothing(InvoiceStatus status)
    {
        var (provider, invoice) = PendingInvoiceWithLink();
        typeof(Invoice).GetProperty(nameof(Invoice.Status))!.SetValue(invoice, status);
        var before = Everything(invoice);

        var exception = Assert.Throws<InvoiceRuleException>(() => invoice.Update(provider, Edited, [Labor]));

        Assert.Equal(InvoiceRule.NotPending, exception.Rule);
        Assert.Equal(before, Everything(invoice));
    }

    public static TheoryData<string> UpdateRefusals => new() { "no items", "too many items", "bad quantity", "taxable with no rate", "another Provider" };

    [Theory]
    [MemberData(nameof(UpdateRefusals))]
    public void A_refused_Update_throws_and_changes_nothing(string refusal)
    {
        var (provider, invoice) = PendingInvoiceWithLink();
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

        var before = Everything(invoice);

        var thrown = Record.Exception(() => invoice.Update(provider, Edited, items));

        // The exact type, so a throw for another reason (a stub, a null) fails the test.
        Assert.NotNull(thrown);
        Assert.Equal(typeof(ArgumentException), thrown.GetType());
        Assert.Equal(before, Everything(invoice));
    }

    [Fact]
    public void CreateFromEstimate_days_after_the_approval_is_dated_the_day_it_is_made_and_keeps_the_Estimates_tax()
    {
        // Approved on Dec 5 in Los Angeles; made again on Dec 9 (18:00 UTC is 10 AM in Los Angeles) after the Settings changed.
        var (provider, job, estimate) = Approved();
        provider.UpdateTaxAndTimeZone(TaxSettings.Create("State tax", 9m), LosAngeles);

        var invoice = Invoice.CreateFromEstimate(provider, job, estimate, Edited);

        Assert.Equal(new DateOnly(2026, 12, 9), invoice.CreatedOn);
        Assert.Equal(
            ("Sales tax", 8.875m, estimate.Subtotal, estimate.Tax, estimate.Total),
            (invoice.TaxName, invoice.TaxRate, invoice.Subtotal, invoice.Tax, invoice.Total));
        Assert.Equal(EstimateStatus.Approved, estimate.Status);
    }

    // A Pending Invoice made on approval, with a working link, and its Provider.
    private static (Provider Provider, Invoice Invoice) PendingInvoiceWithLink()
    {
        var (provider, job, estimate) = Approved();
        var invoice = Invoice.CreateFromEstimate(provider, job, estimate, LateEveningInLosAngeles);
        invoice.GenerateLink(GeneratedAt);
        return (provider, invoice);
    }

    // What an Edit keeps: the number, the day, the Customer and Job copies, the owner and the link.
    private static string Kept(Invoice invoice) =>
        string.Join("|", invoice.Id, invoice.ProviderId, invoice.JobId, invoice.Number, invoice.CreatedOn, invoice.CustomerName, invoice.CustomerPhone, invoice.Address, invoice.LinkToken, invoice.LinkExpiresAt);

    // Everything an Invoice holds, for a refusal that must change nothing.
    private static string Everything(Invoice invoice) =>
        string.Join(
            "|",
            Kept(invoice),
            invoice.Status,
            invoice.Version,
            invoice.TaxName,
            invoice.TaxRate,
            invoice.Subtotal,
            invoice.Tax,
            invoice.Total,
            string.Join(",", invoice.Items.Select(item => $"{item.Id}:{item.Name}:{item.UnitPrice}:{item.Quantity}:{item.Position}")));
}