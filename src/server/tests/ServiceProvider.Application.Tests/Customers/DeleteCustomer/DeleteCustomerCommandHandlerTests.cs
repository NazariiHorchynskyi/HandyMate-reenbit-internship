using NSubstitute;

using ServiceProvider.Application.Customers;
using ServiceProvider.Application.Customers.DeleteCustomer;
using ServiceProvider.Domain.Customers;

namespace ServiceProvider.Application.Tests.Customers.DeleteCustomer;

/// <summary>
/// Deleting a Customer who has no Jobs (Story 2.3, Design Note 2.3-T6): one delete, and one look at the Customer only when it deleted
/// nothing, which tells a Customer with a Job or archived from one who is gone.
/// </summary>
public sealed class DeleteCustomerCommandHandlerTests
{
    private readonly ICustomerRepository _repository = Substitute.For<ICustomerRepository>();
    private readonly DeleteCustomerCommandHandler _handler;
    private readonly Customer _customer = Customer.Create(
        Guid.NewGuid(), new DateTimeOffset(2026, 12, 17, 12, 0, 0, TimeSpan.Zero), "Linda Carter", "linda@example.com", [], [], null, null, null);

    public DeleteCustomerCommandHandlerTests() => _handler = new DeleteCustomerCommandHandler(_repository);

    [Fact]
    public async Task A_deleted_Customer_is_deleted_and_not_looked_up()
    {
        _repository.DeleteWithoutJobsAsync(_customer.Id, Arg.Any<CancellationToken>()).Returns(true);

        Assert.Equal(CustomerDeleteStatus.Deleted, await DeleteAsync());

        await _repository.DidNotReceiveWithAnyArgs().FindAsync(default, default);
    }

    [Fact]
    public async Task Nothing_deleted_and_no_Customer_is_not_found()
    {
        Assert.Equal(CustomerDeleteStatus.NotFound, await DeleteAsync());
    }

    [Fact]
    public async Task Nothing_deleted_with_the_Customer_still_there_cannot_be_deleted_and_is_not_repeated()
    {
        _repository.FindAsync(_customer.Id, Arg.Any<CancellationToken>()).Returns(_customer);

        Assert.Equal(CustomerDeleteStatus.CannotBeDeleted, await DeleteAsync());

        await _repository.Received(1).DeleteWithoutJobsAsync(_customer.Id, Arg.Any<CancellationToken>());
    }

    private Task<CustomerDeleteStatus> DeleteAsync() =>
        _handler.HandleAsync(new DeleteCustomerCommand(_customer.Id), CancellationToken.None);
}