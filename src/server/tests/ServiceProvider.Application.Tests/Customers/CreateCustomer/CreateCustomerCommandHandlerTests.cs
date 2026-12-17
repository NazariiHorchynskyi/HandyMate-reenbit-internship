using NSubstitute;

using ServiceProvider.Application.Customers;
using ServiceProvider.Application.Customers.CreateCustomer;
using ServiceProvider.Application.Providers;
using ServiceProvider.Domain.Customers;

namespace ServiceProvider.Application.Tests.Customers.CreateCustomer;

public sealed class CreateCustomerCommandHandlerTests
{
    private static readonly DateTimeOffset UtcNow = new(2026, 11, 16, 12, 0, 0, TimeSpan.Zero);
    private static readonly Guid ProviderId = Guid.NewGuid();
    private static readonly string[] ExpectedNumbers1 = ["5552345678", "5553456789"];

    private readonly ICustomerRepository _repository = Substitute.For<ICustomerRepository>();
    private readonly ICurrentProvider _currentProvider = Substitute.For<ICurrentProvider>();
    private readonly CreateCustomerCommandHandler _handler;

    public CreateCustomerCommandHandlerTests()
    {
        _currentProvider.ProviderId.Returns(ProviderId);
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(true);
        _handler = new CreateCustomerCommandHandler(_repository, _currentProvider, new FixedTimeProvider(UtcNow));
    }

    [Fact]
    public async Task Saves_a_new_Customer_of_the_signed_in_Provider_and_returns_its_card()
    {
        var card = new CustomerCardInput(
            " Linda  Carter ",
            " linda@example.com ",
            ["(555) 234-5678"],
            [new CustomerAddressCardInput("12 Main St", CustomerAddressLabel.Other, "Lake house")],
            "Mike",
            "555 345 6789",
            " Dog in yard ");

        Customer? saved = null;
        _repository.When(repository => repository.Add(Arg.Any<Customer>())).Do(call => saved = call.Arg<Customer>());

        var result = await _handler.HandleAsync(new CreateCustomerCommand(card), CancellationToken.None);

        Assert.Equal(CustomerChangeStatus.Saved, result.Status);
        Assert.NotNull(saved);
        Assert.Equal(ProviderId, saved.ProviderId);
        Assert.Equal(UtcNow, saved.CreatedAt);
        await _repository.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());

        var customer = result.Customer!;
        Assert.Equal(saved.Id, customer.Id);
        Assert.Equal("Linda Carter", customer.Name);
        Assert.Equal("linda@example.com", customer.Email);
        Assert.Equal(["5552345678"], customer.Phones);
        Assert.Equal("Lake house", Assert.Single(customer.Addresses).OtherLabel);
        Assert.Equal("5553456789", customer.OnSiteContactPhone);
        Assert.Equal("Dog in yard", customer.PrivateNotes);
        Assert.Equal(0, customer.Version);
        // A new Customer has no Job yet (Story 2.3, Design Note 2.3-T6).
        Assert.True(customer.CanBeDeleted);
    }

    [Fact]
    public async Task Invalid_input_returns_every_error_and_adds_nothing()
    {
        var result = await _handler.HandleAsync(
            new CreateCustomerCommand(new CustomerCardInput(null, "abc", null, null, null, null, null)),
            CancellationToken.None);

        Assert.Equal(CustomerChangeStatus.Invalid, result.Status);
        Assert.Equal(
            [
                new CustomerError(CustomerErrorCodes.NameRequired, "name"),
                new CustomerError(CustomerErrorCodes.EmailInvalid, "email"),
            ],
            result.Errors);
        Assert.Null(result.Customer);
        _repository.DidNotReceiveWithAnyArgs().Add(default!);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
    }

    [Fact]
    public async Task It_looks_for_the_saved_10_digits_of_every_phone_among_the_other_Customers()
    {
        var card = new CustomerCardInput(
            "Linda", "l@example.com", ["(555) 234-5678", "+1 555 345 6789"], null, "Mike", "555 999 8888", null);

        var result = await _handler.HandleAsync(new CreateCustomerCommand(card), CancellationToken.None);

        Assert.Equal(CustomerChangeStatus.Saved, result.Status);
        // A new Customer has no own numbers to leave out, and the On-site phone is not one of the numbers checked.
        await _repository.Received(1).FindOtherWithPhoneAsync(
            Arg.Is<IReadOnlyList<string>>(numbers => numbers.SequenceEqual(ExpectedNumbers1)),
            null,
            Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task A_phone_of_another_Customer_saves_nothing_and_returns_that_Customer()
    {
        var other = new DuplicateCustomer(Guid.NewGuid(), "Ana Ruiz");
        _repository.FindOtherWithPhoneAsync(Arg.Any<IReadOnlyList<string>>(), Arg.Any<Guid?>(), Arg.Any<CancellationToken>())
            .Returns(other);

        var result = await _handler.HandleAsync(
            new CreateCustomerCommand(new CustomerCardInput("Linda", "l@example.com", ["5552345678"], null, null, null, null)),
            CancellationToken.None);

        Assert.Equal(CustomerChangeStatus.DuplicatePhone, result.Status);
        Assert.Equal(other, result.Duplicate);
        Assert.Null(result.Customer);
        _repository.DidNotReceiveWithAnyArgs().Add(default!);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
    }

    [Fact]
    public async Task Save_anyway_skips_the_check_and_saves()
    {
        _repository.FindOtherWithPhoneAsync(Arg.Any<IReadOnlyList<string>>(), Arg.Any<Guid?>(), Arg.Any<CancellationToken>())
            .Returns(new DuplicateCustomer(Guid.NewGuid(), "Ana Ruiz"));

        var result = await _handler.HandleAsync(
            new CreateCustomerCommand(
                new CustomerCardInput("Linda", "l@example.com", ["5552345678"], null, null, null, null),
                SaveAnyway: true),
            CancellationToken.None);

        Assert.Equal(CustomerChangeStatus.Saved, result.Status);
        _repository.Received(1).Add(Arg.Any<Customer>());
        await _repository.DidNotReceiveWithAnyArgs().FindOtherWithPhoneAsync(default!, default, default);
    }

    [Fact]
    public async Task Invalid_input_is_refused_before_the_phones_are_looked_up()
    {
        await _handler.HandleAsync(
            new CreateCustomerCommand(new CustomerCardInput(null, "abc", ["5552345678"], null, null, null, null)),
            CancellationToken.None);

        await _repository.DidNotReceiveWithAnyArgs().FindOtherWithPhoneAsync(default!, default, default);
    }

    [Fact]
    public async Task Without_a_signed_in_Provider_it_throws_and_adds_nothing()
    {
        _currentProvider.ProviderId.Returns((Guid?)null);

        await Assert.ThrowsAsync<InvalidOperationException>(() => _handler.HandleAsync(
            new CreateCustomerCommand(new CustomerCardInput("Linda", "l@example.com", null, null, null, null, null)),
            CancellationToken.None));

        _repository.DidNotReceiveWithAnyArgs().Add(default!);
    }
}