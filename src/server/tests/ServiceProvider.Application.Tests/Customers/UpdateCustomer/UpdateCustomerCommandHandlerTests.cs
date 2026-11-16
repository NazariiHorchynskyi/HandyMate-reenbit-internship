using NSubstitute;

using ServiceProvider.Application.Customers;
using ServiceProvider.Application.Customers.UpdateCustomer;
using ServiceProvider.Domain.Customers;

namespace ServiceProvider.Application.Tests.Customers.UpdateCustomer;

public sealed class UpdateCustomerCommandHandlerTests
{
    private static readonly DateTimeOffset UtcNow = new(2026, 11, 16, 12, 0, 0, TimeSpan.Zero);

    private readonly ICustomerRepository _repository = Substitute.For<ICustomerRepository>();
    private readonly UpdateCustomerCommandHandler _handler;

    public UpdateCustomerCommandHandlerTests() => _handler = new UpdateCustomerCommandHandler(_repository);

    [Fact]
    public async Task Replaces_the_whole_card_and_returns_it_with_the_next_version()
    {
        var customer = SavedCustomer();
        _repository.FindAsync(customer.Id, Arg.Any<CancellationToken>()).Returns(customer);
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(true);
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
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(false);

        var result = await _handler.HandleAsync(new UpdateCustomerCommand(customer.Id, ValidCard(), Version: 0), CancellationToken.None);

        Assert.Equal(CustomerChangeStatus.ChangedElsewhere, result.Status);
        Assert.Null(result.Customer);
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