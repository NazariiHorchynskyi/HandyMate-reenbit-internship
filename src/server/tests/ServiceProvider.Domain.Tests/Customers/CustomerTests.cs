using ServiceProvider.Domain.Customers;

namespace ServiceProvider.Domain.Tests.Customers;

public sealed class CustomerTests
{
    private static readonly Guid ProviderId = Guid.NewGuid();
    private static readonly DateTimeOffset UtcNow = new(2026, 11, 16, 12, 0, 0, TimeSpan.Zero);

    [Fact]
    public void Create_saves_every_field_cleaned_up_with_version_0()
    {
        var customer = Customer.Create(
            ProviderId,
            UtcNow,
            "  Linda   Carter ",
            "  Linda@Example.com ",
            ["(555) 234-5678", "+1 555 999 8888"],
            [new CustomerAddressInput(" 12  Main St, Apt #4 ", CustomerAddressLabel.Home)],
            " Mike ",
            "555.211.2222",
            "  Dog in yard,\nside gate ");

        Assert.NotEqual(Guid.Empty, customer.Id);
        Assert.Equal(ProviderId, customer.ProviderId);
        Assert.Equal(UtcNow, customer.CreatedAt);
        Assert.Equal("Linda Carter", customer.Name);
        Assert.Equal("Linda@Example.com", customer.Email);
        Assert.Equal(["5552345678", "5559998888"], customer.Phones.Select(phone => phone.Number));
        Assert.Equal([0, 1], customer.Phones.Select(phone => phone.Position));
        var address = Assert.Single(customer.Addresses);
        Assert.Equal("12 Main St, Apt #4", address.Text);
        Assert.Equal(CustomerAddressLabel.Home, address.Label);
        Assert.Null(address.OtherLabel);
        Assert.Equal("Mike", customer.OnSiteContactName);
        Assert.Equal("5552112222", customer.OnSiteContactPhone);
        Assert.Equal("Dog in yard,\nside gate", customer.PrivateNotes);
        Assert.Equal(0, customer.Version);
    }

    [Fact]
    public void Create_with_only_a_name_and_an_email_leaves_everything_else_empty()
    {
        var customer = Minimal();

        Assert.Empty(customer.Phones);
        Assert.Empty(customer.Addresses);
        Assert.Null(customer.OnSiteContactName);
        Assert.Null(customer.OnSiteContactPhone);
        Assert.Null(customer.PrivateNotes);
    }

    [Fact]
    public void Create_requires_a_Provider_and_a_UTC_time()
    {
        Assert.Throws<ArgumentException>(() => Customer.Create(Guid.Empty, UtcNow, "Linda", "l@example.com", [], [], null, null, null));
        Assert.Throws<ArgumentException>(() => Customer.Create(
            ProviderId, new DateTimeOffset(2026, 11, 16, 12, 0, 0, TimeSpan.FromHours(2)), "Linda", "l@example.com", [], [], null, null, null));
    }

    [Fact]
    public void An_On_site_contact_can_have_only_a_name_or_only_a_phone()
    {
        var nameOnly = Customer.Create(ProviderId, UtcNow, "Linda", "l@example.com", [], [], "Mike", "  ", null);
        var phoneOnly = Customer.Create(ProviderId, UtcNow, "Linda", "l@example.com", [], [], null, "5552345678", null);

        Assert.Equal(("Mike", (string?)null), (nameOnly.OnSiteContactName, nameOnly.OnSiteContactPhone));
        Assert.Equal(((string?)null, "5552345678"), (phoneOnly.OnSiteContactName, phoneOnly.OnSiteContactPhone));
    }

    [Theory]
    [InlineData(null)]
    [InlineData("   ")]
    [InlineData("John #2")]
    [InlineData("-.'")]
    public void A_missing_or_invalid_name_throws(string? name)
    {
        Assert.Throws<ArgumentException>(() => Customer.Create(ProviderId, UtcNow, name!, "l@example.com", [], [], null, null, null));
    }

    [Fact]
    public void A_name_of_100_characters_is_accepted_and_101_is_refused()
    {
        Assert.Equal(100, Customer.Create(ProviderId, UtcNow, new string('a', 100), "l@example.com", [], [], null, null, null).Name.Length);
        Assert.Throws<ArgumentException>(() => Customer.Create(ProviderId, UtcNow, new string('a', 101), "l@example.com", [], [], null, null, null));
    }

    [Fact]
    public void The_On_site_contact_follows_the_Name_and_Phone_rules()
    {
        Assert.Throws<ArgumentException>(() => Customer.Create(ProviderId, UtcNow, "Linda", "l@example.com", [], [], "Mike #2", null, null));
        Assert.Throws<ArgumentException>(() => Customer.Create(ProviderId, UtcNow, "Linda", "l@example.com", [], [], new string('a', 101), null, null));
        Assert.Throws<ArgumentException>(() => Customer.Create(ProviderId, UtcNow, "Linda", "l@example.com", [], [], null, "555 234", null));
    }

    [Theory]
    [InlineData(null)]
    [InlineData("  ")]
    public void A_missing_email_throws(string? email)
    {
        Assert.Throws<ArgumentException>(() => Customer.Create(ProviderId, UtcNow, "Linda", email!, [], [], null, null, null));
    }

    [Fact]
    public void An_email_of_254_characters_is_accepted_and_255_is_refused()
    {
        Assert.Equal(254, Customer.Create(ProviderId, UtcNow, "Linda", new string('a', 254), [], [], null, null, null).Email.Length);
        Assert.Throws<ArgumentException>(() => Customer.Create(ProviderId, UtcNow, "Linda", new string('a', 255), [], [], null, null, null));
    }

    [Fact]
    public void Up_to_3_valid_phones_are_accepted()
    {
        Assert.Equal(3, Customer.Create(ProviderId, UtcNow, "Linda", "l@example.com", ["5552345678", "5552345679", "5552345678"], [], null, null, null).Phones.Count);
        Assert.Throws<ArgumentException>(() => Customer.Create(
            ProviderId, UtcNow, "Linda", "l@example.com", ["5552345678", "5552345679", "5552345670", "5552345671"], [], null, null, null));
        Assert.Throws<ArgumentException>(() => Customer.Create(ProviderId, UtcNow, "Linda", "l@example.com", ["555 234 567"], [], null, null, null));
        Assert.Throws<ArgumentException>(() => Customer.Create(ProviderId, UtcNow, "Linda", "l@example.com", [""], [], null, null, null));
    }

    [Fact]
    public void Up_to_3_Addresses_of_up_to_250_characters_are_accepted()
    {
        CustomerAddressInput[] three = [Home(new string('a', 250)), Home("12 Main St"), Home("5 Elm Rd")];
        Assert.Equal(250, Create(three).Addresses[0].Text.Length);

        Assert.Throws<ArgumentException>(() => Create([.. three, Home("7 Oak Ave")]));
        Assert.Throws<ArgumentException>(() => Create([Home(new string('a', 251))]));
        Assert.Throws<ArgumentException>(() => Create([Home("   ")]));
        Assert.Throws<ArgumentException>(() => Create([Home("12 Main St @ Apt 4")]));
        Assert.Throws<ArgumentException>(() => Create([new CustomerAddressInput("12 Main St", (CustomerAddressLabel)42)]));
    }

    [Fact]
    public void Other_needs_its_label_text_of_up_to_20_characters()
    {
        var customer = Create([new CustomerAddressInput("5 Lake Rd", CustomerAddressLabel.Other, "  Lake   house ")]);
        Assert.Equal("Lake house", customer.Addresses[0].OtherLabel);
        Assert.Equal(20, Create([new CustomerAddressInput("5 Lake Rd", CustomerAddressLabel.Other, new string('a', 20))]).Addresses[0].OtherLabel!.Length);

        Assert.Throws<ArgumentException>(() => Create([new CustomerAddressInput("5 Lake Rd", CustomerAddressLabel.Other, " ")]));
        Assert.Throws<ArgumentException>(() => Create([new CustomerAddressInput("5 Lake Rd", CustomerAddressLabel.Other, new string('a', 21))]));
        Assert.Throws<ArgumentException>(() => Create([new CustomerAddressInput("5 Lake Rd", CustomerAddressLabel.Other, "Lake @ house")]));
    }

    [Fact]
    public void A_label_text_is_dropped_with_any_label_but_Other()
    {
        var customer = Create([new CustomerAddressInput("5 Lake Rd", CustomerAddressLabel.Rental, "Lake house")]);

        Assert.Null(customer.Addresses[0].OtherLabel);
    }

    [Fact]
    public void Notes_of_1000_characters_are_accepted_and_1001_are_refused()
    {
        Assert.Equal(1000, Customer.Create(ProviderId, UtcNow, "Linda", "l@example.com", [], [], null, null, new string('n', 1000)).PrivateNotes!.Length);
        var refused = Assert.Throws<ArgumentException>(() => Customer.Create(ProviderId, UtcNow, "Linda", "l@example.com", [], [], null, null, new string('n', 1001)));
        Assert.DoesNotContain("nnn", refused.Message, StringComparison.Ordinal); // the notes never get into the message
    }

    [Fact]
    public void Update_replaces_everything_in_the_sent_order_and_raises_the_version()
    {
        var customer = Customer.Create(
            ProviderId,
            UtcNow,
            "Linda",
            "l@example.com",
            ["5552111111", "5552222222", "5553333333"],
            [Home("1 First St"), Home("2 Second St")],
            "Mike",
            "5554444444",
            "Old notes");

        customer.Update(
            "Linda Carter",
            "linda@example.com",
            ["5552222222", "5555555555"],
            [new CustomerAddressInput("2 Second St", CustomerAddressLabel.Rental)],
            null,
            null,
            null);

        Assert.Equal("Linda Carter", customer.Name);
        Assert.Equal("linda@example.com", customer.Email);
        Assert.Equal(["5552222222", "5555555555"], customer.Phones.Select(phone => phone.Number));
        Assert.Equal([0, 1], customer.Phones.Select(phone => phone.Position));
        var address = Assert.Single(customer.Addresses);
        Assert.Equal(("2 Second St", CustomerAddressLabel.Rental), (address.Text, address.Label));
        Assert.Null(customer.OnSiteContactName);
        Assert.Null(customer.OnSiteContactPhone);
        Assert.Null(customer.PrivateNotes);
        Assert.Equal(1, customer.Version);
        Assert.Equal(ProviderId, customer.ProviderId);
    }

    [Fact]
    public void Update_that_breaks_a_rule_changes_nothing()
    {
        var customer = Customer.Create(ProviderId, UtcNow, "Linda", "l@example.com", ["5552111111"], [Home("1 First St")], null, null, "Notes");

        Assert.Throws<ArgumentException>(() => customer.Update("Linda Carter", "x@example.com", ["5552222222"], [Home("2 Second St")], null, null, new string('n', 1001)));

        Assert.Equal("Linda", customer.Name);
        Assert.Equal("l@example.com", customer.Email);
        Assert.Equal("5552111111", Assert.Single(customer.Phones).Number);
        Assert.Equal("1 First St", Assert.Single(customer.Addresses).Text);
        Assert.Equal("Notes", customer.PrivateNotes);
        Assert.Equal(0, customer.Version);
    }

    [Fact]
    public void Each_update_raises_the_version_by_1()
    {
        var customer = Minimal();

        customer.Update("Linda", "l@example.com", [], [], null, null, null);
        customer.Update("Linda", "l@example.com", [], [], null, null, null);

        Assert.Equal(2, customer.Version);
    }

    [Fact]
    public void Archive_and_Restore_raise_the_version_only_on_a_real_change()
    {
        var customer = Minimal();

        Assert.False(customer.Restore());
        Assert.True(customer.Archive(UtcNow));
        Assert.False(customer.Archive(UtcNow.AddHours(1)));
        Assert.Equal(UtcNow, customer.ArchivedAt);
        Assert.Equal(1, customer.Version);

        Assert.True(customer.Restore());
        Assert.False(customer.Restore());
        Assert.Null(customer.ArchivedAt);
        Assert.Equal(2, customer.Version);
    }

    [Fact]
    public void Archive_requires_a_UTC_time()
    {
        var customer = Minimal();

        Assert.Throws<ArgumentException>(() => customer.Archive(new DateTimeOffset(2026, 11, 17, 12, 0, 0, TimeSpan.FromHours(2))));
        Assert.Equal(0, customer.Version);
    }

    private static Customer Minimal() => Customer.Create(ProviderId, UtcNow, "Linda", "l@example.com", [], [], null, null, null);

    private static Customer Create(CustomerAddressInput[] addresses) =>
        Customer.Create(ProviderId, UtcNow, "Linda", "l@example.com", [], addresses, null, null, null);

    private static CustomerAddressInput Home(string text) => new(text, CustomerAddressLabel.Home);
}