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
public sealed partial class EstimateTests
{
    private const string Chicago = "America/Chicago";

    // 04:30 UTC on Dec 2 is still Dec 1 in Chicago.
    private static readonly DateTimeOffset UtcNow = new(2026, 12, 2, 4, 30, 0, TimeSpan.Zero);
    private const decimal DefaultRate = 8.875m;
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

        var versionBefore = provider.Version;

        Estimate.Create(provider, job, customer, UtcNow, [Valve]);

        Assert.Equal(1, provider.LastEstimateNumber);
        Assert.Equal(versionBefore + 1, provider.Version);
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
        var before = (provider.Version, provider.LastEstimateNumber);

        Assert.Throws<ArgumentException>(() => Estimate.Create(provider, job, customer, UtcNow, []));

        AssertNothingChanged(provider, job, before);
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData("Line\nbreak")]
    public void A_bad_Line_item_name_is_refused_and_does_not_use_a_number(string name)
    {
        var (provider, job, customer) = Given();
        var before = (provider.Version, provider.LastEstimateNumber);

        Assert.Throws<ArgumentException>(() => Estimate.Create(provider, job, customer, UtcNow, [Valve, Valve with { Name = name }]));

        AssertNothingChanged(provider, job, before);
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
        var before = (provider.Version, provider.LastEstimateNumber);
        var unitPrice = decimal.Parse(price, CultureInfo.InvariantCulture);

        Assert.Throws<ArgumentException>(() => Estimate.Create(provider, job, customer, UtcNow, [Valve with { UnitPrice = unitPrice }]));

        AssertNothingChanged(provider, job, before);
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
        var before = (provider.Version, provider.LastEstimateNumber);

        var exception = Assert.Throws<ArgumentException>(() => Estimate.Create(provider, job, customer, UtcNow, [.. Enumerable.Repeat(Valve, 21)]));

        Assert.Equal("items", exception.ParamName);
        Assert.Contains("20", exception.Message, StringComparison.Ordinal);
        AssertNothingChanged(provider, job, before);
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
        var before = (provider.Version, provider.LastEstimateNumber);

        Assert.Throws<ArgumentException>(() => Estimate.Create(provider, job, customer, UtcNow, [Valve with { Quantity = quantity }]));

        AssertNothingChanged(provider, job, before);
    }

    [Fact]
    public void An_unknown_type_or_tax_status_is_refused()
    {
        var (provider, job, customer) = Given();
        var before = (provider.Version, provider.LastEstimateNumber);

        Assert.Throws<ArgumentException>(() => Estimate.Create(provider, job, customer, UtcNow, [Valve with { Type = (CatalogItemType)99 }]));
        Assert.Throws<ArgumentException>(() => Estimate.Create(provider, job, customer, UtcNow, [Valve with { TaxStatus = (TaxStatus)99 }]));
        AssertNothingChanged(provider, job, before);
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
        var before = (provider.Version, provider.LastEstimateNumber);

        Assert.Throws<ArgumentException>(() => Estimate.Create(provider, job, customer, new DateTimeOffset(2026, 12, 1, 12, 0, 0, TimeSpan.FromHours(2)), [Valve]));

        AssertNothingChanged(provider, job, before);
    }

    [Fact]
    public void Create_copies_the_Providers_tax_name_and_rate_and_works_out_the_money_when_every_item_is_Taxable()
    {
        var (provider, job, customer) = Given();

        var estimate = Estimate.Create(provider, job, customer, UtcNow, [Valve, Valve with { UnitPrice = 10m, Quantity = 1 }]);

        Assert.Equal("Sales tax", estimate.TaxName);
        Assert.Equal(8.875m, estimate.TaxRate);
        Assert.Equal(100m, estimate.Subtotal);
        Assert.Equal(8.88m, estimate.Tax);
        Assert.Equal(108.88m, estimate.Total);
    }

    [Fact]
    public void The_tax_is_worked_out_on_the_Taxable_items_only()
    {
        var (provider, job, customer) = Given();

        var estimate = Estimate.Create(provider, job, customer, UtcNow, [Valve, Labor]);

        Assert.Equal(170.5m, estimate.Subtotal);
        Assert.Equal(7.99m, estimate.Tax);
        Assert.Equal(178.49m, estimate.Total);
        Assert.Equal("Sales tax", estimate.TaxName);
        Assert.Equal(8.875m, estimate.TaxRate);
    }

    [Fact]
    public void The_mockup_example_gives_the_subtotal_tax_and_total_of_the_card()
    {
        var (provider, job, customer) = Given(taxRate: 8.25m);

        var estimate = Estimate.Create(
            provider,
            job,
            customer,
            UtcNow,
            [Valve with { UnitPrice = 90m, Quantity = 1 }, Labor with { UnitPrice = 120m, Quantity = 1 }]);

        Assert.Equal(210m, estimate.Subtotal);
        Assert.Equal(7.43m, estimate.Tax);
        Assert.Equal(217.43m, estimate.Total);
        Assert.Equal(8.25m, estimate.TaxRate);
    }

    [Fact]
    public void The_subtotal_of_two_items_of_90_and_one_of_120_is_300()
    {
        var (provider, job, customer) = Given(taxRate: 8.25m);

        var estimate = Estimate.Create(
            provider,
            job,
            customer,
            UtcNow,
            [Valve with { UnitPrice = 90m, Quantity = 2 }, Labor with { UnitPrice = 120m, Quantity = 1 }]);

        Assert.Equal(300m, estimate.Subtotal);
    }

    [Fact]
    public void The_tax_is_rounded_half_up_to_the_cent_and_the_total_is_the_subtotal_plus_the_tax()
    {
        var (provider, job, customer) = Given(taxRate: 10m);

        var estimate = Estimate.Create(provider, job, customer, UtcNow, [Valve with { UnitPrice = 0.05m, Quantity = 1 }]);

        Assert.Equal(0.01m, estimate.Tax);
        Assert.Equal(0.06m, estimate.Total);
    }

    [Fact]
    public void With_no_Taxable_item_the_tax_values_are_none_and_the_total_is_the_subtotal_even_when_a_rate_is_set()
    {
        var (provider, job, customer) = Given();

        var estimate = Estimate.Create(provider, job, customer, UtcNow, [Labor, Labor with { Quantity = 2 }]);

        Assert.Null(estimate.TaxName);
        Assert.Null(estimate.TaxRate);
        Assert.Null(estimate.Tax);
        Assert.Equal(241.5m, estimate.Subtotal);
        Assert.Equal(241.5m, estimate.Total);
    }

    [Fact]
    public void With_no_Taxable_item_and_no_tax_rate_the_Estimate_is_made_as_usual()
    {
        var (provider, job, customer) = Given(taxRate: 0m);

        var estimate = Estimate.Create(provider, job, customer, UtcNow, [Labor]);

        Assert.Equal("E-0001", estimate.Number);
        Assert.Null(estimate.TaxName);
        Assert.Null(estimate.TaxRate);
        Assert.Null(estimate.Tax);
        Assert.Equal(80.5m, estimate.Total);
    }

    [Fact]
    public void A_Taxable_item_with_no_tax_rate_is_refused_and_does_not_use_a_number()
    {
        var (provider, job, customer) = Given(taxRate: 0m);
        var before = (provider.Version, provider.LastEstimateNumber);

        Assert.Throws<ArgumentException>(() => Estimate.Create(provider, job, customer, UtcNow, [Labor, Valve]));

        AssertNothingChanged(provider, job, before);
    }

    [Fact]
    public void A_rate_without_a_name_gives_a_tax_with_no_name()
    {
        var (provider, job, customer) = Given(taxRate: 0m);
        provider.UpdateTaxAndTimeZone(NamelessTax(5m), Chicago);

        var estimate = Estimate.Create(provider, job, customer, UtcNow, [Valve]);

        Assert.Null(estimate.TaxName);
        Assert.Equal(5m, estimate.TaxRate);
        Assert.Equal(4.50m, estimate.Tax);
        Assert.Equal(94.50m, estimate.Total);
    }

    [Fact]
    public void Changing_the_Providers_tax_later_does_not_change_the_Estimate()
    {
        var (provider, job, customer) = Given();
        var estimate = Estimate.Create(provider, job, customer, UtcNow, [Valve]);

        provider.UpdateTaxAndTimeZone(TaxSettings.Create("VAT", 20m), Chicago);

        Assert.Equal("Sales tax", estimate.TaxName);
        Assert.Equal(8.875m, estimate.TaxRate);
        Assert.Equal(7.99m, estimate.Tax);
        Assert.Equal(97.99m, estimate.Total);
    }

    [Fact]
    public void The_largest_Estimate_at_a_rate_of_100_percent_fits_the_money_columns()
    {
        var (provider, job, customer) = Given(taxRate: 100m);

        var estimate = Estimate.Create(
            provider, job, customer, UtcNow, [.. Enumerable.Repeat(Valve with { UnitPrice = 999_999.99m, Quantity = 999 }, 20)]);

        Assert.Equal(19_979_999_800.20m, estimate.Subtotal);
        Assert.Equal(19_979_999_800.20m, estimate.Tax);
        Assert.Equal(39_959_999_600.40m, estimate.Total);
    }

    [Fact]
    public void The_tax_is_rounded_once_on_the_sum_of_the_Taxable_items()
    {
        var (provider, job, customer) = Given(taxRate: 10m);

        var estimate = Estimate.Create(
            provider, job, customer, UtcNow, [Valve with { UnitPrice = 0.05m, Quantity = 1 }, Valve with { UnitPrice = 0.05m, Quantity = 1 }]);

        // 10% of 0.10 is 0.01; rounding each line first would give 0.01 + 0.01 = 0.02.
        Assert.Equal(0.01m, estimate.Tax);
        Assert.Equal(0.11m, estimate.Total);
    }

    [Fact]
    public void A_Taxable_item_priced_0_with_a_rate_above_0_still_stores_the_tax_name_rate_and_a_tax_of_0()
    {
        var (provider, job, customer) = Given();

        var estimate = Estimate.Create(provider, job, customer, UtcNow, [Valve with { UnitPrice = 0m }]);

        Assert.Equal("Sales tax", estimate.TaxName);
        Assert.Equal(8.875m, estimate.TaxRate);
        Assert.Equal(0.00m, estimate.Tax);
        Assert.Equal(0m, estimate.Total);
    }

    [Fact]
    public void A_Taxable_item_priced_0_with_no_tax_rate_is_refused_and_does_not_use_a_number()
    {
        var (provider, job, customer) = Given(taxRate: 0m);
        var before = (provider.Version, provider.LastEstimateNumber);

        Assert.Throws<ArgumentException>(() => Estimate.Create(provider, job, customer, UtcNow, [Valve with { UnitPrice = 0m }]));

        AssertNothingChanged(provider, job, before);
    }

    // Edit (Story 4.4, Design Note 4.4-T1): Update replaces the Line items of a Draft with the current Settings.
    [Fact]
    public void Update_replaces_the_Line_items_with_new_ids_in_the_order_sent_and_raises_the_version_by_1()
    {
        var (provider, job, customer) = Given();
        var estimate = Estimate.Create(provider, job, customer, UtcNow, [Valve, Labor]);
        var oldIds = estimate.Items.Select(item => item.Id).ToArray();
        var later = UtcNow.AddHours(1);

        estimate.Update(provider, later, [Labor with { Quantity = 3 }, Valve with { Name = "  Pipe  " }, Valve]);

        Assert.Equal(["Labor", "Pipe", "Valve"], estimate.Items.Select(item => item.Name));
        Assert.Equal([0, 1, 2], estimate.Items.Select(item => item.Position));
        Assert.Equal([3, 2, 2], estimate.Items.Select(item => item.Quantity));
        Assert.Equal(3, estimate.Items.Select(item => item.Id).Distinct().Count());
        Assert.Empty(estimate.Items.Select(item => item.Id).Intersect(oldIds));
        Assert.All(estimate.Items, item => Assert.Equal(estimate.Id, item.EstimateId));
        Assert.Equal(1, estimate.Version);

        estimate.Update(provider, later, [Valve]);

        Assert.Equal(2, estimate.Version);
    }

    [Fact]
    public void Update_keeps_the_number_the_day_the_copies_the_Job_the_status_and_the_Providers_number_and_version()
    {
        var (provider, job, customer) = Given(phones: ["(555) 234-5678"], address: "12 Main St");
        var estimate = Estimate.Create(provider, job, customer, UtcNow, [Valve]);
        var providerBefore = (provider.Version, provider.LastEstimateNumber);
        var jobVersion = job.Version;
        customer.Update("Someone Else", "else@example.com", ["5553456789"], [], null, null, null);

        estimate.Update(provider, UtcNow.AddDays(3), [Labor]);

        Assert.Equal(("E-0001", new DateOnly(2026, 12, 1)), (estimate.Number, estimate.CreatedOn));
        Assert.Equal(("Linda Carter", "5552345678", "12 Main St"), (estimate.CustomerName, estimate.CustomerPhone, estimate.Address));
        Assert.Equal((job.Id, provider.Id, EstimateStatus.Draft), (estimate.JobId, estimate.ProviderId, estimate.Status));
        Assert.Same(estimate, job.Estimate);
        Assert.Equal(providerBefore, (provider.Version, provider.LastEstimateNumber));
        Assert.Equal(jobVersion, job.Version);
    }

    [Fact]
    public void Update_works_out_the_money_with_the_Providers_current_tax_settings()
    {
        var (provider, job, customer) = Given();
        var estimate = Estimate.Create(provider, job, customer, UtcNow, [Valve]);
        Assert.Equal(8.875m, estimate.TaxRate);

        provider.UpdateTaxAndTimeZone(TaxSettings.Create("VAT", 20m), Chicago);
        estimate.Update(provider, UtcNow, [Valve, Labor]);

        Assert.Equal(("VAT", 20m), (estimate.TaxName, estimate.TaxRate));
        Assert.Equal(170.5m, estimate.Subtotal);
        Assert.Equal(18m, estimate.Tax);
        Assert.Equal(188.5m, estimate.Total);
    }

    [Fact]
    public void Update_to_items_with_no_Taxable_item_has_no_tax_name_rate_or_tax_and_a_total_equal_to_the_subtotal()
    {
        var (provider, job, customer) = Given();
        var estimate = Estimate.Create(provider, job, customer, UtcNow, [Valve]);

        estimate.Update(provider, UtcNow, [Labor]);

        Assert.Null(estimate.TaxName);
        Assert.Null(estimate.TaxRate);
        Assert.Null(estimate.Tax);
        Assert.Equal(80.5m, estimate.Subtotal);
        Assert.Equal(80.5m, estimate.Total);
    }

    [Fact]
    public void Update_with_no_Taxable_item_and_a_tax_rate_of_0_is_saved()
    {
        var (provider, job, customer) = Given(taxRate: 0m);
        var estimate = Estimate.Create(provider, job, customer, UtcNow, [Labor]);

        estimate.Update(provider, UtcNow, [Labor with { Quantity = 2 }]);

        Assert.Equal(161m, estimate.Total);
        Assert.Equal(1, estimate.Version);
    }

    public static TheoryData<string> RefusedEdits => new() { "none", "too many", "bad name", "bad price", "bad quantity", "taxable with rate 0" };

    [Theory]
    [MemberData(nameof(RefusedEdits))]
    public void A_refused_Update_changes_nothing_and_keeps_the_old_Line_items(string kind)
    {
        var (provider, job, customer) = Given(taxRate: kind == "taxable with rate 0" ? 0m : DefaultRate);
        var estimate = kind == "taxable with rate 0"
            ? Estimate.Create(provider, job, customer, UtcNow, [Labor])
            : Estimate.Create(provider, job, customer, UtcNow, [Valve, Labor]);
        var before = Snapshot(estimate);
        var providerBefore = (provider.Version, provider.LastEstimateNumber);
        IReadOnlyList<EstimateLineItemInput> items = kind switch
        {
            "none" => [],
            "too many" => [.. Enumerable.Repeat(Labor, EstimateRules.MaxItems + 1)],
            "bad name" => [Labor, Labor with { Name = "  " }],
            "bad price" => [Labor with { UnitPrice = 1.005m }],
            "bad quantity" => [Labor with { Quantity = 1000 }],
            _ => [Labor, Valve],
        };

        Assert.Throws<ArgumentException>(() => estimate.Update(provider, UtcNow.AddHours(1), items));

        Assert.Equal(before, Snapshot(estimate));
        Assert.Equal(providerBefore, (provider.Version, provider.LastEstimateNumber));
    }

    [Theory]
    [InlineData(1)]
    [InlineData(20)]
    public void Update_takes_exactly_1_and_exactly_20_Line_items(int count)
    {
        var (provider, job, customer) = Given();
        var estimate = Estimate.Create(provider, job, customer, UtcNow, [Valve, Labor]);

        estimate.Update(provider, UtcNow.AddHours(1), [.. Enumerable.Repeat(Labor, count)]);

        Assert.Equal(count, estimate.Items.Count);
        Assert.Equal(Enumerable.Range(0, count), estimate.Items.Select(item => item.Position));
        Assert.Equal(1, estimate.Version);
    }

    [Fact]
    public void Update_by_another_Provider_is_refused_and_changes_nothing()
    {
        var (provider, job, customer) = Given();
        var estimate = Estimate.Create(provider, job, customer, UtcNow, [Valve]);
        var before = Snapshot(estimate);
        var (other, _, _) = Given();

        Assert.Throws<ArgumentException>(() => estimate.Update(other, UtcNow, [Labor]));

        Assert.Equal(before, Snapshot(estimate));
    }

    [Theory]
    [InlineData(EstimateStatus.Approved)]
    [InlineData(EstimateStatus.NotApproved)]
    [InlineData(EstimateStatus.Canceled)]
    public void Update_of_an_Estimate_that_is_not_a_Draft_breaks_the_not_Draft_rule_and_changes_nothing(EstimateStatus status)
    {
        var (provider, job, customer) = Given();
        var estimate = Estimate.Create(provider, job, customer, UtcNow, [Valve]);
        SetStatus(estimate, status);
        var before = Snapshot(estimate);

        var exception = Assert.Throws<EstimateRuleException>(() => estimate.Update(provider, UtcNow, [Labor]));

        Assert.Equal(EstimateRule.NotDraft, exception.Rule);
        Assert.Equal(before, Snapshot(estimate));
    }

    [Fact]
    public void Update_of_an_Estimate_that_is_not_a_Draft_is_refused_before_the_items_are_checked()
    {
        var (provider, job, customer) = Given();
        var estimate = Estimate.Create(provider, job, customer, UtcNow, [Valve]);
        job.Cancel(new DateOnly(2026, 12, 1));

        Assert.Equal(EstimateStatus.Canceled, estimate.Status);
        Assert.Equal(EstimateRule.NotDraft, Assert.Throws<EstimateRuleException>(() => estimate.Update(provider, UtcNow, [])).Rule);
    }

    [Fact]
    public void GuardDraft_lets_a_Draft_pass()
    {
        var (provider, job, customer) = Given();
        var estimate = Estimate.Create(provider, job, customer, UtcNow, [Valve]);

        estimate.GuardDraft();

        Assert.Equal(EstimateStatus.Draft, estimate.Status);
    }

    [Theory]
    [InlineData(EstimateStatus.Approved)]
    [InlineData(EstimateStatus.NotApproved)]
    [InlineData(EstimateStatus.Canceled)]
    public void GuardDraft_refuses_every_other_status_with_the_not_Draft_rule(EstimateStatus status)
    {
        var (provider, job, customer) = Given();
        var estimate = Estimate.Create(provider, job, customer, UtcNow, [Valve]);
        SetStatus(estimate, status);

        Assert.Equal(EstimateRule.NotDraft, Assert.Throws<EstimateRuleException>(estimate.GuardDraft).Rule);
    }

    [Fact]
    public void GuardNotInvoiced_lets_an_Estimate_whose_Job_has_no_Invoice_pass() => Estimate.GuardNotInvoiced(jobHasInvoice: false);

    [Fact]
    public void GuardNotInvoiced_refuses_an_Estimate_whose_Job_has_an_Invoice_with_the_Invoiced_rule() =>
        Assert.Equal(EstimateRule.Invoiced, Assert.Throws<EstimateRuleException>(() => Estimate.GuardNotInvoiced(jobHasInvoice: true)).Rule);

    // Nothing in the Domain sets Approved or NotApproved yet (Story 4.6), so the state is set the way the answer will.
    private static void SetStatus(Estimate estimate, EstimateStatus status) =>
        typeof(Estimate).GetProperty(nameof(Estimate.Status))!.SetValue(estimate, status);

    private static string Snapshot(Estimate estimate) => string.Join(
        "|",
        estimate.Number,
        estimate.Status,
        estimate.Version,
        estimate.TaxName,
        estimate.TaxRate,
        estimate.Subtotal,
        estimate.Tax,
        estimate.Total,
        string.Join(",", estimate.Items.Select(item => $"{item.Id}/{item.Position}/{item.Name}/{item.UnitPrice}/{item.Quantity}")));

    // Tax settings always have a name above 0% (TaxSettings.Create); only old or hand-written data can break that.
    private static TaxSettings NamelessTax(decimal rate) =>
        (TaxSettings)typeof(TaxSettings)
            .GetConstructor(System.Reflection.BindingFlags.NonPublic | System.Reflection.BindingFlags.Instance, [typeof(string), typeof(decimal)])!
            .Invoke([null, rate]);

    // before: the Provider's version and last Estimate number as they were before the refused call.
    private static void AssertNothingChanged(Provider provider, Job job, (int Version, int LastEstimateNumber) before)
    {
        Assert.Equal(before.LastEstimateNumber, provider.LastEstimateNumber);
        Assert.Equal(before.Version, provider.Version);
        Assert.Null(job.Estimate);
    }

    private static (Provider Provider, Job Job, Customer Customer) Given(
        IReadOnlyList<string>? phones = null,
        string? address = "12 Main St",
        decimal taxRate = DefaultRate)
    {
        var provider = Provider.Create(Guid.NewGuid(), UtcNow, Chicago);
        if (taxRate > 0m)
        {
            provider.UpdateTaxAndTimeZone(TaxSettings.Create("Sales tax", taxRate), Chicago);
        }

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