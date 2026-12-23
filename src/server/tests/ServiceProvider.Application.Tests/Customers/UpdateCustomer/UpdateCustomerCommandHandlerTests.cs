using NSubstitute;

using ServiceProvider.Application.Customers;
using ServiceProvider.Application.Customers.UpdateCustomer;
using ServiceProvider.Domain.Customers;

namespace ServiceProvider.Application.Tests.Customers.UpdateCustomer;

public sealed class UpdateCustomerCommandHandlerTests
{
    private static readonly DateTimeOffset UtcNow = new(2026, 11, 16, 12, 0, 0, TimeSpan.Zero);
    private static readonly string[] AddedNumbers = ["5553456789"];

    private readonly ICustomerRepository _repository = Substitute.For<ICustomerRepository>();
    private readonly UpdateCustomerCommandHandler _handler;

    public UpdateCustomerCommandHandlerTests() => _handler = new UpdateCustomerCommandHandler(_repository);

    [Fact]
    public async Task Replaces_the_whole_card_and_returns_it_with_the_next_version()
    {
        var customer = SavedCustomer();
        _repository.FindAsync(customer.Id, Arg.Any<CancellationToken>()).Returns(customer);
        SavesAre(true);
        var card = new CustomerCardInput(
            "Linda Carter",
            "linda@example.com",
            ["555-999-8888", "(555) 234-5678"],
            [new CustomerAddressCardInput("7 Oak Ave", CustomerAddressLabel.Rental, "dropped")],
            null,
            null,
            null);

        var result = await _handler.HandleAsync(new UpdateCustomerCommand(customer.Id, card, Version: 0), CancellationToken.None);

        Assert.Equal(CustomerChangeStatus.Saved, result.Status);
        var saved = result.Customer!;
        Assert.Equal("Linda Carter", saved.Name);
        Assert.Equal(["5559998888", "5552345678"], saved.Phones);
        var address = Assert.Single(saved.Addresses);
        Assert.Equal(("7 Oak Ave", CustomerAddressLabel.Rental, (string?)null), (address.Text, address.Label, address.OtherLabel));
        Assert.Null(saved.OnSiteContactName);
        Assert.Null(saved.PrivateNotes);
        Assert.Equal(1, saved.Version);
    }

    // Read before the save, so a failed read never hides a saved change (Story 2.3, Design Note 2.3-T6).
    [Theory]
    [InlineData(false, true)]
    [InlineData(true, false)]
    public async Task The_answer_says_whether_the_Customer_has_no_Jobs_read_before_the_save(bool hasJobs, bool expected)
    {
        var customer = SavedCustomer();
        _repository.FindAsync(customer.Id, Arg.Any<CancellationToken>()).Returns(customer);
        SavesAre(true);
        _repository.HasJobsAsync(customer.Id, Arg.Any<CancellationToken>()).Returns(hasJobs);

        var result = await _handler.HandleAsync(new UpdateCustomerCommand(customer.Id, ValidCard(), Version: 0), CancellationToken.None);

        Assert.Equal(expected, result.Customer!.CanBeDeleted);
        Received.InOrder(() =>
        {
            _repository.HasJobsAsync(customer.Id, Arg.Any<CancellationToken>());
            _repository.SaveShownDetailsAsync(customer.Id, Arg.Any<CancellationToken>());
        });
    }

    [Fact]
    public async Task Invalid_input_returns_the_errors_without_loading_anything()
    {
        var result = await _handler.HandleAsync(
            new UpdateCustomerCommand(Guid.NewGuid(), new CustomerCardInput("Linda", null, ["123"], null, null, null, null), 0),
            CancellationToken.None);

        Assert.Equal(CustomerChangeStatus.Invalid, result.Status);
        Assert.Equal(
            [
                new CustomerError(CustomerErrorCodes.EmailRequired, "email"),
                new CustomerError(CustomerErrorCodes.PhoneInvalid, "phones[0]"),
            ],
            result.Errors);
        await _repository.DidNotReceiveWithAnyArgs().FindAsync(default, default);
    }

    [Fact]
    public async Task A_missing_or_another_Providers_id_is_not_found()
    {
        _repository.FindAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>()).Returns((Customer?)null);

        var result = await _handler.HandleAsync(new UpdateCustomerCommand(Guid.NewGuid(), ValidCard(), 0), CancellationToken.None);

        Assert.Equal(CustomerChangeStatus.NotFound, result.Status);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
    }

    [Fact]
    public async Task An_older_version_is_changed_elsewhere_and_changes_nothing()
    {
        var customer = SavedCustomer();
        customer.Update("Linda", "l@example.com", [], [], null, null, null); // version 1
        _repository.FindAsync(customer.Id, Arg.Any<CancellationToken>()).Returns(customer);

        var result = await _handler.HandleAsync(new UpdateCustomerCommand(customer.Id, ValidCard(), Version: 0), CancellationToken.None);

        Assert.Equal(CustomerChangeStatus.ChangedElsewhere, result.Status);
        Assert.Equal("Linda", customer.Name);
        Assert.Equal(1, customer.Version);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
    }

    [Fact]
    public async Task A_save_that_loses_the_race_in_the_database_is_changed_elsewhere()
    {
        var customer = SavedCustomer();
        _repository.FindAsync(customer.Id, Arg.Any<CancellationToken>()).Returns(customer);
        SavesAre(false);

        var result = await _handler.HandleAsync(new UpdateCustomerCommand(customer.Id, ValidCard(), Version: 0), CancellationToken.None);

        Assert.Equal(CustomerChangeStatus.ChangedElsewhere, result.Status);
        Assert.Null(result.Customer);
    }

    [Fact]
    public async Task Numbers_the_Customer_already_has_are_not_looked_up_and_the_edit_saves()
    {
        var customer = SavedCustomer();
        _repository.FindAsync(customer.Id, Arg.Any<CancellationToken>()).Returns(customer);
        SavesAre(true);
        // The same number in another format, and a new email: nothing to ask about, even if another Customer shares it.
        _repository.FindOtherWithPhoneAsync(Arg.Any<IReadOnlyList<string>>(), Arg.Any<Guid?>(), Arg.Any<CancellationToken>())
            .Returns(new DuplicateCustomer(Guid.NewGuid(), "Ana Ruiz"));
        var card = new CustomerCardInput("Linda", "new@example.com", ["(555) 234-5678"], null, null, "555 999 8888", null);

        var result = await _handler.HandleAsync(new UpdateCustomerCommand(customer.Id, card, Version: 0), CancellationToken.None);

        Assert.Equal(CustomerChangeStatus.Saved, result.Status);
        await _repository.DidNotReceiveWithAnyArgs().FindOtherWithPhoneAsync(default!, default, default);
    }

    [Fact]
    public async Task Only_a_number_the_Customer_does_not_have_yet_is_looked_up_and_the_Customer_is_left_out()
    {
        var customer = SavedCustomer();
        _repository.FindAsync(customer.Id, Arg.Any<CancellationToken>()).Returns(customer);
        SavesAre(true);
        var card = new CustomerCardInput("Linda", "l@example.com", ["(555) 234-5678", "555 345 6789"], null, null, null, null);

        var result = await _handler.HandleAsync(new UpdateCustomerCommand(customer.Id, card, Version: 0), CancellationToken.None);

        Assert.Equal(CustomerChangeStatus.Saved, result.Status);
        await _repository.Received(1).FindOtherWithPhoneAsync(
            Arg.Is<IReadOnlyList<string>>(numbers => numbers.SequenceEqual(AddedNumbers)),
            customer.Id,
            Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task A_phone_of_another_Customer_changes_nothing_and_returns_that_Customer()
    {
        var customer = SavedCustomer();
        var other = new DuplicateCustomer(Guid.NewGuid(), "Ana Ruiz");
        _repository.FindAsync(customer.Id, Arg.Any<CancellationToken>()).Returns(customer);
        _repository.FindOtherWithPhoneAsync(Arg.Any<IReadOnlyList<string>>(), customer.Id, Arg.Any<CancellationToken>()).Returns(other);
        var card = new CustomerCardInput("Renamed", "l@example.com", ["5553456789"], null, null, null, null);

        var result = await _handler.HandleAsync(new UpdateCustomerCommand(customer.Id, card, Version: 0), CancellationToken.None);

        Assert.Equal(CustomerChangeStatus.DuplicatePhone, result.Status);
        Assert.Equal(other, result.Duplicate);
        // The loaded Customer is as it was: Update did not run.
        Assert.Equal("Linda", customer.Name);
        Assert.Equal(0, customer.Version);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
    }

    [Fact]
    public async Task Save_anyway_skips_the_check_and_saves()
    {
        var customer = SavedCustomer();
        _repository.FindAsync(customer.Id, Arg.Any<CancellationToken>()).Returns(customer);
        SavesAre(true);
        var card = new CustomerCardInput("Linda", "l@example.com", ["5553456789"], null, null, null, null);

        var result = await _handler.HandleAsync(
            new UpdateCustomerCommand(customer.Id, card, Version: 0, SaveAnyway: true),
            CancellationToken.None);

        Assert.Equal(CustomerChangeStatus.Saved, result.Status);
        Assert.Equal(1, result.Customer!.Version);
        await _repository.DidNotReceiveWithAnyArgs().FindOtherWithPhoneAsync(default!, default, default);
    }

    [Fact]
    public async Task An_older_version_is_changed_elsewhere_before_any_phone_is_looked_up()
    {
        var customer = SavedCustomer();
        customer.Update("Linda", "l@example.com", [], [], null, null, null); // version 1
        _repository.FindAsync(customer.Id, Arg.Any<CancellationToken>()).Returns(customer);
        _repository.FindOtherWithPhoneAsync(Arg.Any<IReadOnlyList<string>>(), Arg.Any<Guid?>(), Arg.Any<CancellationToken>())
            .Returns(new DuplicateCustomer(Guid.NewGuid(), "Ana Ruiz"));
        var card = new CustomerCardInput("Linda", "l@example.com", ["5553456789"], null, null, null, null);

        var result = await _handler.HandleAsync(new UpdateCustomerCommand(customer.Id, card, Version: 0), CancellationToken.None);

        Assert.Equal(CustomerChangeStatus.ChangedElsewhere, result.Status);
        await _repository.DidNotReceiveWithAnyArgs().FindOtherWithPhoneAsync(default!, default, default);
    }

    [Fact]
    public async Task Invalid_input_is_refused_before_the_phones_are_looked_up()
    {
        await _handler.HandleAsync(
            new UpdateCustomerCommand(Guid.NewGuid(), new CustomerCardInput("Linda", "abc", ["5553456789"], null, null, null, null), 0),
            CancellationToken.None);

        await _repository.DidNotReceiveWithAnyArgs().FindOtherWithPhoneAsync(default!, default, default);
    }

    // BUG-054: open documents show the name and the first phone, so only an edit of those raises their versions.
    [Theory]
    [InlineData("Linda", "5552345678", "New notes", false)]
    [InlineData("Linda Carter", "5552345678", "Notes", true)]
    [InlineData("Linda", "5559998888", "Notes", true)]
    [InlineData("Linda", null, "Notes", true)]
    public async Task Only_an_edit_of_the_name_or_the_first_phone_is_saved_with_the_open_documents(string name, string? phone, string notes, bool shown)
    {
        var customer = SavedCustomer();
        _repository.FindAsync(customer.Id, Arg.Any<CancellationToken>()).Returns(customer);
        SavesAre(true);
        var card = new CustomerCardInput(name, "new@example.com", phone is null ? null : [phone, "5552223333"], null, null, null, notes);

        var result = await _handler.HandleAsync(new UpdateCustomerCommand(customer.Id, card, Version: 0, SaveAnyway: true), CancellationToken.None);

        Assert.Equal(CustomerChangeStatus.Saved, result.Status);
        await _repository.Received(shown ? 1 : 0).SaveShownDetailsAsync(customer.Id, Arg.Any<CancellationToken>());
        await _repository.Received(shown ? 0 : 1).SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    private void SavesAre(bool saved)
    {
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(saved);
        _repository.SaveShownDetailsAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>()).Returns(saved);
    }

    private static CustomerCardInput ValidCard() => new("Mary-Jane O'Brien", "mj@example.com", null, null, null, null, null);

    private static Customer SavedCustomer() => Customer.Create(
        Guid.NewGuid(),
        UtcNow,
        "Linda",
        "l@example.com",
        ["5552345678"],
        [new CustomerAddressInput("12 Main St", CustomerAddressLabel.Home)],
        "Mike",
        "5553456789",
        "Notes");
}