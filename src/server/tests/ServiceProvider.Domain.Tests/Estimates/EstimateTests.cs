using System.Globalization;

using ServiceProvider.Domain.CatalogItems;
using ServiceProvider.Domain.Customers;
using ServiceProvider.Domain.Estimates;
using ServiceProvider.Domain.Jobs;
using ServiceProvider.Domain.Providers;

namespace ServiceProvider.Domain.Tests.Estimates;

/// <summary>
/// Making the Estimate of a Job (Story 4.1, Design Note 4.1-T1, sections 2 and 4): a Draft at version 0 with the next
/// number of the Provider, a copy of the Customer's name and first phone and of the Job's address, the Line items in the
/// order entered, and every rule checked before the number is taken.
/// </summary>
public sealed class EstimateTests
{
    private const string Chicago = "America/Chicago";

    // 04:30 UTC on Dec 2 is still Dec 1 in Chicago.
    private static readonly DateTimeOffset UtcNow = new(2026, 12, 2, 4, 30, 0, TimeSpan.Zero);
    private static readonly EstimateLineItemInput Valve = new("Valve", 45m, CatalogItemType.Material, TaxStatus.Taxable, 2);
    private static readonly EstimateLineItemInput Labor = new("Labor", 80.5m, CatalogItemType.Service, TaxStatus.NotTaxable, 1);

    [Fact]
    public void Create_makes_a_Draft_at_version_0_with_the_first_number_of_the_Provider()
    {
        var (provider, job, customer) = Given();

        var estimate = Estimate.Create(provider, job, customer, UtcNow, [Valve, Labor]);

        Assert.NotEqual(Guid.Empty, estimate.Id);
        Assert.Equal(provider.Id, estimate.ProviderId);
        Assert.Equal(job.Id, estimate.JobId);
        Assert.Equal("E-0001", estimate.Number);
        Assert.Equal(EstimateStatus.Draft, estimate.Status);
        Assert.Equal(0, estimate.Version);
        Assert.Same(estimate, job.Estimate);
    }

    [Fact]
    public void Create_takes_the_number_from_the_Provider_and_raises_its_version()
    {
        var (provider, job, customer) = Given();

        Estimate.Create(provider, job, customer, UtcNow, [Valve]);

        Assert.Equal(1, provider.LastEstimateNumber);
        Assert.Equal(1, provider.Version);
    }

    [Fact]
    public void The_next_Estimate_of_the_Provider_gets_the_next_number()
    {
        var (provider, firstJob, customer) = Given();
        var secondJob = NewJob(provider, customer);

        var first = Estimate.Create(provider, firstJob, customer, UtcNow, [Valve]);
        var second = Estimate.Create(provider, secondJob, customer, UtcNow, [Valve]);

        Assert.Equal(["E-0001", "E-0002"], [first.Number, second.Number]);
    }

    [Fact]
    public void CreatedOn_is_the_day_in_the_Providers_time_zone()
    {
        var (provider, job, customer) = Given();

        var estimate = Estimate.Create(provider, job, customer, UtcNow, [Valve]);

        Assert.Equal(new DateOnly(2026, 12, 1), estimate.CreatedOn);
    }

    [Fact]
    public void Create_copies_the_Customer_name_and_first_phone_by_Position_and_the_Job_address()
    {
        var (provider, job, customer) = Given(phones: ["(555) 234-5678", "555 345 6789"], address: "12 Main St");

        var estimate = Estimate.Create(provider, job, customer, UtcNow, [Valve]);

        Assert.Equal("Linda Carter", estimate.CustomerName);
        Assert.Equal("5552345678", estimate.CustomerPhone);
        Assert.Equal("12 Main St", estimate.Address);
    }

    [Fact]
    public void A_Customer_without_a_phone_and_a_Job_without_an_address_give_none()
    {
        var (provider, job, customer) = Given(phones: [], address: null);

        var estimate = Estimate.Create(provider, job, customer, UtcNow, [Valve]);

        Assert.Null(estimate.CustomerPhone);
        Assert.Null(estimate.Address);
    }

    [Fact]
    public void Changing_the_Customer_later_does_not_change_the_copy()
    {
        var (provider, job, customer) = Given();
        var estimate = Estimate.Create(provider, job, customer, UtcNow, [Valve]);

        customer.Update("Someone Else", "else@example.com", ["5553456789"], [], null, null, null);

        Assert.Equal("Linda Carter", estimate.CustomerName);
        Assert.Equal("5552345678", estimate.CustomerPhone);
    }

    [Fact]
    public void The_Line_items_keep_the_order_entered_in_with_their_own_ids_and_a_price_of_2_decimals()
    {
        var (provider, job, customer) = Given();

        var estimate = Estimate.Create(provider, job, customer, UtcNow, [Valve, Labor]);

        Assert.Equal(["Valve", "Labor"], estimate.Items.Select(item => item.Name));
        Assert.Equal([0, 1], estimate.Items.Select(item => item.Position));
        Assert.Equal(2, estimate.Items.Select(item => item.Id).Distinct().Count());
        Assert.All(estimate.Items, item => Assert.Equal(estimate.Id, item.EstimateId));
        Assert.Equal([45.00m, 80.50m], estimate.Items.Select(item => item.UnitPrice));
        Assert.Equal("80.50", estimate.Items[1].UnitPrice.ToString(CultureInfo.InvariantCulture));
        Assert.Equal([CatalogItemType.Material, CatalogItemType.Service], estimate.Items.Select(item => item.Type));
        Assert.Equal([TaxStatus.Taxable, TaxStatus.NotTaxable], estimate.Items.Select(item => item.TaxStatus));
        Assert.Equal([2, 1], estimate.Items.Select(item => item.Quantity));
    }

    [Fact]
    public void A_Line_item_name_is_trimmed()
    {
        var (provider, job, customer) = Given();

        var estimate = Estimate.Create(provider, job, customer, UtcNow, [Valve with { Name = "  Valve  " }]);

        Assert.Equal("Valve", Assert.Single(estimate.Items).Name);
    }

    [Fact]
    public void The_price_can_be_0_and_the_most_999999_99()
    {
        var (provider, job, customer) = Given();

        var estimate = Estimate.Create(provider, job, customer, UtcNow, [Valve with { UnitPrice = 0m }, Valve with { UnitPrice = 999_999.99m }]);

        Assert.Equal([0m, 999_999.99m], estimate.Items.Select(item => item.UnitPrice));
    }

    [Fact]
    public void An_Estimate_without_a_Line_item_is_refused_and_does_not_use_a_number()
    {
        var (provider, job, customer) = Given();

        Assert.Throws<ArgumentException>(() => Estimate.Create(provider, job, customer, UtcNow, []));

        AssertNothingChanged(provider, job);
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData("Line\nbreak")]
    public void A_bad_Line_item_name_is_refused_and_does_not_use_a_number(string name)
    {
        var (provider, job, customer) = Given();

        Assert.Throws<ArgumentException>(() => Estimate.Create(provider, job, customer, UtcNow, [Valve, Valve with { Name = name }]));

        AssertNothingChanged(provider, job);
    }

    [Fact]
    public void A_name_of_100_characters_is_allowed_and_one_of_101_is_refused()
    {
        var (provider, job, customer) = Given();

        var estimate = Estimate.Create(provider, job, customer, UtcNow, [Valve with { Name = new string('a', 100) }]);

        Assert.Equal(100, Assert.Single(estimate.Items).Name.Length);
        var (otherProvider, otherJob, otherCustomer) = Given();
        Assert.Throws<ArgumentException>(() => Estimate.Create(otherProvider, otherJob, otherCustomer, UtcNow, [Valve with { Name = new string('a', 101) }]));
    }

    [Theory]
    [InlineData("-0.01")]
    [InlineData("1000000")]
    [InlineData("10.001")]
    public void A_price_out_of_range_or_with_3_decimals_is_refused_and_does_not_use_a_number(string price)
    {
        var (provider, job, customer) = Given();
        var unitPrice = decimal.Parse(price, CultureInfo.InvariantCulture);

        Assert.Throws<ArgumentException>(() => Estimate.Create(provider, job, customer, UtcNow, [Valve with { UnitPrice = unitPrice }]));

        AssertNothingChanged(provider, job);
    }

    [Fact]
    public void An_Estimate_can_have_20_Line_items()
    {
        var (provider, job, customer) = Given();

        var estimate = Estimate.Create(provider, job, customer, UtcNow, [.. Enumerable.Repeat(Valve, 20)]);

        Assert.Equal(20, estimate.Items.Count);
        Assert.Equal(Enumerable.Range(0, 20), estimate.Items.Select(item => item.Position));
    }

    [Fact]
    public void An_Estimate_with_21_Line_items_is_refused_and_does_not_use_a_number()
    {
        var (provider, job, customer) = Given();

        var exception = Assert.Throws<ArgumentException>(() => Estimate.Create(provider, job, customer, UtcNow, [.. Enumerable.Repeat(Valve, 21)]));

        Assert.Equal("items", exception.ParamName);
        Assert.Contains("20", exception.Message, StringComparison.Ordinal);
        AssertNothingChanged(provider, job);
    }

    [Fact]
    public void A_quantity_of_999_is_allowed()
    {
        var (provider, job, customer) = Given();

        var estimate = Estimate.Create(provider, job, customer, UtcNow, [Valve with { Quantity = 999 }]);

        Assert.Equal(999, Assert.Single(estimate.Items).Quantity);
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-1)]
    [InlineData(1000)]
    [InlineData(int.MaxValue)]
    public void A_quantity_out_of_1_to_999_is_refused_and_does_not_use_a_number(int quantity)
    {
        var (provider, job, customer) = Given();

        Assert.Throws<ArgumentException>(() => Estimate.Create(provider, job, customer, UtcNow, [Valve with { Quantity = quantity }]));

        AssertNothingChanged(provider, job);
    }

    [Fact]
    public void An_unknown_type_or_tax_status_is_refused()
    {
        var (provider, job, customer) = Given();

        Assert.Throws<ArgumentException>(() => Estimate.Create(provider, job, customer, UtcNow, [Valve with { Type = (CatalogItemType)99 }]));
        Assert.Throws<ArgumentException>(() => Estimate.Create(provider, job, customer, UtcNow, [Valve with { TaxStatus = (TaxStatus)99 }]));
        AssertNothingChanged(provider, job);
    }

    [Fact]
    public void A_Job_that_already_has_an_Estimate_is_refused_and_does_not_use_a_number()
    {
        var (provider, job, customer) = Given();
        Estimate.Create(provider, job, customer, UtcNow, [Valve]);

        Assert.Throws<InvalidOperationException>(() => Estimate.Create(provider, job, customer, UtcNow, [Valve]));

        Assert.Equal(1, provider.LastEstimateNumber);
    }

    [Fact]
    public void A_Canceled_or_Completed_Job_is_refused()
    {
        var (provider, canceled, customer) = Given();
        canceled.Cancel(new DateOnly(2026, 12, 1));
        var completed = NewJob(provider, customer);
        completed.Complete(new DateOnly(2026, 12, 1));

        Assert.Throws<InvalidOperationException>(() => Estimate.Create(provider, canceled, customer, UtcNow, [Valve]));
        Assert.Throws<InvalidOperationException>(() => Estimate.Create(provider, completed, customer, UtcNow, [Valve]));
        Assert.Equal(0, provider.LastEstimateNumber);
    }

    [Fact]
    public void A_Job_or_Customer_of_another_Provider_is_refused()
    {
        var (_, job, customer) = Given();
        var (other, _, _) = Given();

        Assert.Throws<ArgumentException>(() => Estimate.Create(other, job, customer, UtcNow, [Valve]));
        Assert.Equal(0, other.LastEstimateNumber);
    }

    [Fact]
    public void A_time_that_is_not_UTC_is_refused_and_does_not_use_a_number()
    {
        var (provider, job, customer) = Given();

        Assert.Throws<ArgumentException>(() => Estimate.Create(provider, job, customer, new DateTimeOffset(2026, 12, 1, 12, 0, 0, TimeSpan.FromHours(2)), [Valve]));

        AssertNothingChanged(provider, job);
    }

    private static void AssertNothingChanged(Provider provider, Job job)
    {
        Assert.Equal(0, provider.LastEstimateNumber);
        Assert.Equal(0, provider.Version);
        Assert.Null(job.Estimate);
    }

    private static (Provider Provider, Job Job, Customer Customer) Given(
        IReadOnlyList<string>? phones = null,
        string? address = "12 Main St")
    {
        var provider = Provider.Create(Guid.NewGuid(), UtcNow, Chicago);
        var customer = Customer.Create(
            provider.Id, UtcNow, "Linda Carter", "linda@example.com", phones ?? ["(555) 234-5678"], [], null, null, null);
        var job = NewJob(provider, customer, address);
        return (provider, job, customer);
    }

    private static Job NewJob(Provider provider, Customer customer, string? address = "12 Main St") =>
        Job.Create(
            provider.Id,
            customer.Id,
            UtcNow,
            Chicago,
            address,
            "Fix kitchen sink",
            [new VisitInput(new DateOnly(2026, 12, 2), new TimeOnly(9, 0), new TimeOnly(10, 0), "Inspect the leak")]);
}