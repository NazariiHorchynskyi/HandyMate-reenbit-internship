using NSubstitute;

using ServiceProvider.Application.Customers;
using ServiceProvider.Application.Customers.ArchiveCustomer;
using ServiceProvider.Application.Customers.RestoreCustomer;
using ServiceProvider.Domain.Customers;

namespace ServiceProvider.Application.Tests.Customers;

/// <summary>
/// <c>canBeDeleted</c> in the answers of Archive and Restore (Story 2.3, Design Note 2.3-T6): false once archived, else whether the
/// Customer has no Jobs. The Jobs are read before the save, so a failed read never hides a saved change.
/// </summary>
public sealed class CustomerStateChangeTests
{
    private static readonly DateTimeOffset UtcNow = new(2026, 12, 17, 12, 0, 0, TimeSpan.Zero);

    private readonly ICustomerRepository _repository = Substitute.For<ICustomerRepository>();
    private readonly Customer _customer = Customer.Create(Guid.NewGuid(), UtcNow, "Linda Carter", "linda@example.com", [], [], null, null, null);

    public CustomerStateChangeTests()
    {
        _repository.FindAsync(_customer.Id, Arg.Any<CancellationToken>()).Returns(_customer);
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(true);
    }

    [Theory]
    [InlineData(false, true)]
    [InlineData(true, false)]
    public async Task Restore_answers_whether_the_Customer_has_no_Jobs_read_before_the_save(bool hasJobs, bool expected)
    {
        _customer.Archive(UtcNow);
        _repository.HasJobsAsync(_customer.Id, Arg.Any<CancellationToken>()).Returns(hasJobs);

        var result = await new RestoreCustomerCommandHandler(_repository)
            .HandleAsync(new RestoreCustomerCommand(_customer.Id), CancellationToken.None);

        Assert.Equal(CustomerChangeStatus.Saved, result.Status);
        Assert.Equal(expected, result.Customer!.CanBeDeleted);
        Received.InOrder(() =>
        {
            _repository.HasJobsAsync(_customer.Id, Arg.Any<CancellationToken>());
            _repository.SaveChangesAsync(Arg.Any<CancellationToken>());
        });
    }

    [Fact]
    public async Task Restore_of_an_active_Customer_changes_nothing_and_answers_it_too()
    {
        var result = await new RestoreCustomerCommandHandler(_repository)
            .HandleAsync(new RestoreCustomerCommand(_customer.Id), CancellationToken.None);

        Assert.True(result.Customer!.CanBeDeleted);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
    }

    [Fact]
    public async Task Archive_answers_false_also_with_no_Jobs()
    {
        var result = await new ArchiveCustomerCommandHandler(_repository, new FixedTimeProvider(UtcNow))
            .HandleAsync(new ArchiveCustomerCommand(_customer.Id), CancellationToken.None);

        Assert.Equal(UtcNow, result.Customer!.ArchivedAt);
        Assert.False(result.Customer.CanBeDeleted);
    }
}