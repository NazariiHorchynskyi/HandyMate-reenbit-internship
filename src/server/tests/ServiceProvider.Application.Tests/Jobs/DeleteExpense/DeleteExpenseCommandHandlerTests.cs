using NSubstitute;

using ServiceProvider.Application.Jobs;
using ServiceProvider.Application.Jobs.DeleteExpense;
using ServiceProvider.Domain.Jobs;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Application.Tests.Jobs.DeleteExpense;

/// <summary>
/// Deleting an Expense of a Job (Story 6.2, Design Note 6.2-T1): Job or Expense not found, a different version of the
/// Expense, then one save that raises the Job's version; a lost save is changed elsewhere. The Job's status does not matter, and the only Expense can go.
/// </summary>
public sealed class DeleteExpenseCommandHandlerTests
{
    private static readonly DateTimeOffset UtcNow = new(2026, 12, 15, 18, 0, 0, TimeSpan.Zero);
    private static readonly VisitInput FirstVisit = new(new DateOnly(2026, 12, 16), new TimeOnly(9, 0), new TimeOnly(11, 30), "Spread mulch");

    private readonly IJobRepository _repository = Substitute.For<IJobRepository>();
    private readonly DeleteExpenseCommandHandler _handler;
    private Job _job = null!;
    private Expense _expense = null!;
    private Expense _other = null!;

    public DeleteExpenseCommandHandlerTests()
    {
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(true);
        _handler = new DeleteExpenseCommandHandler(_repository);
        Given();
    }

    [Fact]
    public async Task Removes_the_Expense_from_the_found_Job_saves_once_and_raises_the_Job_version()
    {
        var jobVersion = _job.Version;

        var result = await _handler.HandleAsync(new DeleteExpenseCommand(_job.Id, _expense.Id, 0), CancellationToken.None);

        Assert.Equal(ExpenseDeleteStatus.Deleted, result.Status);
        Assert.Equal([_other], _job.Expenses);
        Assert.Equal(jobVersion + 1, _job.Version);
        await _repository.Received(1).FindWithExpensesAsync(_job.Id, Arg.Any<CancellationToken>());
        await _repository.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    [Theory]
    [InlineData(0)]
    [InlineData(2)]
    public async Task A_different_version_of_the_Expense_is_changed_elsewhere_and_deletes_and_saves_nothing(int version)
    {
        _job.UpdateExpense(_expense.Id, "Fuel and oil", 15m);
        var jobVersion = _job.Version;

        var result = await _handler.HandleAsync(new DeleteExpenseCommand(_job.Id, _expense.Id, version), CancellationToken.None);

        Assert.Equal(ExpenseDeleteStatus.ChangedElsewhere, result.Status);
        Assert.Equal([_expense, _other], _job.Expenses);
        Assert.Equal(jobVersion, _job.Version);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
    }

    [Fact]
    public async Task Not_found_is_answered_before_a_different_version()
    {
        var result = await _handler.HandleAsync(new DeleteExpenseCommand(_job.Id, Guid.NewGuid(), 9), CancellationToken.None);

        Assert.Equal(ExpenseDeleteStatus.NotFound, result.Status);
    }

    [Fact]
    public async Task The_only_Expense_is_deleted()
    {
        _job.RemoveExpense(_other.Id);

        var result = await _handler.HandleAsync(new DeleteExpenseCommand(_job.Id, _expense.Id, 0), CancellationToken.None);

        Assert.Equal(ExpenseDeleteStatus.Deleted, result.Status);
        Assert.Empty(_job.Expenses);
    }

    [Fact]
    public async Task A_missing_or_another_Providers_Job_is_not_found_and_saves_nothing()
    {
        var result = await _handler.HandleAsync(new DeleteExpenseCommand(Guid.NewGuid(), _expense.Id, 0), CancellationToken.None);

        Assert.Equal(ExpenseDeleteStatus.NotFound, result.Status);
        Assert.Equal(2, _job.Expenses.Count);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
    }

    [Fact]
    public async Task An_Expense_that_is_not_the_Jobs_or_was_already_deleted_is_not_found_and_saves_nothing()
    {
        _job.RemoveExpense(_other.Id);
        var jobVersion = _job.Version;

        var unknown = await _handler.HandleAsync(new DeleteExpenseCommand(_job.Id, Guid.NewGuid(), 0), CancellationToken.None);
        var deleted = await _handler.HandleAsync(new DeleteExpenseCommand(_job.Id, _other.Id, 0), CancellationToken.None);

        Assert.Equal(ExpenseDeleteStatus.NotFound, unknown.Status);
        Assert.Equal(ExpenseDeleteStatus.NotFound, deleted.Status);
        Assert.Equal([_expense], _job.Expenses);
        Assert.Equal(jobVersion, _job.Version);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
    }

    [Fact]
    public async Task A_save_that_loses_the_race_in_the_database_is_changed_elsewhere()
    {
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(false);

        var result = await _handler.HandleAsync(new DeleteExpenseCommand(_job.Id, _expense.Id, 0), CancellationToken.None);

        Assert.Equal(ExpenseDeleteStatus.ChangedElsewhere, result.Status);
    }

    [Theory]
    [InlineData(JobStatus.Completed)]
    [InlineData(JobStatus.Canceled)]
    public async Task An_Expense_of_a_Completed_or_a_Canceled_Job_is_deleted(JobStatus status)
    {
        if (status == JobStatus.Canceled)
        {
            _job.Cancel(new DateOnly(2026, 12, 15), TestDocumentDetails.Any);
        }
        else
        {
            _job.Complete(new DateOnly(2026, 12, 15));
        }

        var result = await _handler.HandleAsync(new DeleteExpenseCommand(_job.Id, _expense.Id, 0), CancellationToken.None);

        Assert.Equal(ExpenseDeleteStatus.Deleted, result.Status);
        Assert.Equal(status, _job.Status);
        Assert.Equal([_other], _job.Expenses);
        await _repository.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    /// <summary>Builds a Job of one Visit and two Expenses and lets the repository find it.</summary>
    private void Given()
    {
        _job = Job.Create(Guid.NewGuid(), Guid.NewGuid(), UtcNow, "America/Chicago", null, "Spread mulch", [FirstVisit]);
        _expense = _job.AddExpense("Fuel", 12.40m, UtcNow);
        _other = _job.AddExpense("Bags", 5m, UtcNow);
        _repository.FindWithExpensesAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>())
            .Returns(call => call.Arg<Guid>() == _job.Id ? _job : null);
    }
}