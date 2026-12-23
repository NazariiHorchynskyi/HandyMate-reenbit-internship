using NSubstitute;

using ServiceProvider.Application.Jobs;
using ServiceProvider.Application.Jobs.UpdateExpense;
using ServiceProvider.Domain.Jobs;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Application.Tests.Jobs.UpdateExpense;

/// <summary>
/// Editing an Expense of a Job (Story 6.2, Design Note 6.2-T1): validation before the Job is loaded, Job or Expense not
/// found, an older version of the Expense, then one save that raises the Expense's and the Job's versions; a lost save is
/// changed elsewhere. The Job's status does not matter.
/// </summary>
public sealed class UpdateExpenseCommandHandlerTests
{
    private static readonly DateTimeOffset UtcNow = new(2026, 12, 15, 18, 0, 0, TimeSpan.Zero);
    private static readonly VisitInput FirstVisit = new(new DateOnly(2026, 12, 16), new TimeOnly(9, 0), new TimeOnly(11, 30), "Spread mulch");

    private readonly IJobRepository _repository = Substitute.For<IJobRepository>();
    private readonly UpdateExpenseCommandHandler _handler;
    private Job _job = null!;
    private Expense _expense = null!;
    private Expense _other = null!;

    public UpdateExpenseCommandHandlerTests()
    {
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(true);
        _handler = new UpdateExpenseCommandHandler(_repository);
        Given();
    }

    [Fact]
    public async Task Replaces_the_name_and_the_amount_saves_once_and_answers_the_Expense_with_its_next_version_and_the_Job_version_raised()
    {
        var jobVersion = _job.Version;

        var result = await _handler.HandleAsync(
            new UpdateExpenseCommand(_job.Id, _expense.Id, new ExpenseInput("  Diesel ", 80.25m), Version: 0),
            CancellationToken.None);

        Assert.Equal(ExpenseChangeStatus.Saved, result.Status);
        Assert.Equal(new ExpenseDetails(_expense.Id, "Diesel", 80.25m, 1), result.Expense);
        Assert.Empty(result.Errors);
        Assert.Equal(jobVersion + 1, _job.Version);
        Assert.Equal([_expense.Id, _other.Id], _job.Expenses.Select(each => each.Id));
        Assert.Equal(("Bags", 5m, 0), (_other.Name, _other.Amount, _other.Version));
        await _repository.Received(1).FindWithExpensesAsync(_job.Id, Arg.Any<CancellationToken>());
        await _repository.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task Invalid_input_returns_every_error_and_loads_and_saves_nothing()
    {
        var result = await _handler.HandleAsync(
            new UpdateExpenseCommand(_job.Id, _expense.Id, new ExpenseInput(" ", null), 0),
            CancellationToken.None);

        Assert.Equal(ExpenseChangeStatus.Invalid, result.Status);
        Assert.Null(result.Expense);
        Assert.Equal(
            [
                new JobError(ExpenseErrorCodes.NameRequired, "name"),
                new JobError(ExpenseErrorCodes.AmountOutOfRange, "amount"),
            ],
            result.Errors);
        await _repository.DidNotReceiveWithAnyArgs().FindWithExpensesAsync(default, default);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
        Assert.Equal(("Fuel", 12.40m, 0), (_expense.Name, _expense.Amount, _expense.Version));
    }

    [Fact]
    public async Task Invalid_input_is_a_field_error_even_with_an_older_version_and_an_unknown_Job()
    {
        var result = await _handler.HandleAsync(
            new UpdateExpenseCommand(Guid.NewGuid(), Guid.NewGuid(), new ExpenseInput("Fuel", 1.005m), 7),
            CancellationToken.None);

        Assert.Equal(ExpenseChangeStatus.Invalid, result.Status);
        Assert.Equal([new JobError(ExpenseErrorCodes.AmountOutOfRange, "amount")], result.Errors);
        await _repository.DidNotReceiveWithAnyArgs().FindWithExpensesAsync(default, default);
    }

    [Fact]
    public async Task A_missing_or_another_Providers_Job_is_not_found_and_saves_nothing()
    {
        var result = await _handler.HandleAsync(
            new UpdateExpenseCommand(Guid.NewGuid(), _expense.Id, ValidInput(), 0),
            CancellationToken.None);

        Assert.Equal(ExpenseChangeStatus.NotFound, result.Status);
        Assert.Null(result.Expense);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
        Assert.Equal(("Fuel", 0), (_expense.Name, _expense.Version));
    }

    [Fact]
    public async Task An_Expense_that_is_not_the_Jobs_is_not_found_and_saves_nothing()
    {
        var jobVersion = _job.Version;

        var result = await _handler.HandleAsync(
            new UpdateExpenseCommand(_job.Id, Guid.NewGuid(), ValidInput(), 0),
            CancellationToken.None);

        Assert.Equal(ExpenseChangeStatus.NotFound, result.Status);
        Assert.Equal(jobVersion, _job.Version);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
    }

    [Fact]
    public async Task An_older_version_is_changed_elsewhere_and_changes_nothing()
    {
        _job.UpdateExpense(_expense.Id, "Fuel and oil", 15m);
        var jobVersion = _job.Version;

        var result = await _handler.HandleAsync(
            new UpdateExpenseCommand(_job.Id, _expense.Id, ValidInput(), Version: 0),
            CancellationToken.None);

        Assert.Equal(ExpenseChangeStatus.ChangedElsewhere, result.Status);
        Assert.Null(result.Expense);
        Assert.Empty(result.Errors);
        Assert.Equal(("Fuel and oil", 15m, 1), (_expense.Name, _expense.Amount, _expense.Version));
        Assert.Equal(jobVersion, _job.Version);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
    }

    [Fact]
    public async Task A_newer_version_than_the_stored_one_is_changed_elsewhere_too()
    {
        var result = await _handler.HandleAsync(
            new UpdateExpenseCommand(_job.Id, _expense.Id, ValidInput(), Version: 1),
            CancellationToken.None);

        Assert.Equal(ExpenseChangeStatus.ChangedElsewhere, result.Status);
        Assert.Equal(0, _expense.Version);
    }

    [Fact]
    public async Task Only_the_Expenses_version_is_compared_not_the_Jobs()
    {
        // Another Expense added after the client read this one: the Job's version moved, this Expense's did not.
        _job.AddExpense("Gloves", 3m, UtcNow);

        var result = await _handler.HandleAsync(
            new UpdateExpenseCommand(_job.Id, _expense.Id, ValidInput(), Version: 0),
            CancellationToken.None);

        Assert.Equal(ExpenseChangeStatus.Saved, result.Status);
        Assert.Equal(1, result.Expense!.Version);
    }

    [Fact]
    public async Task A_name_and_amount_equal_to_the_stored_ones_answer_the_same_Expense_and_save_nothing()
    {
        var jobVersion = _job.Version;

        var result = await _handler.HandleAsync(
            new UpdateExpenseCommand(_job.Id, _expense.Id, new ExpenseInput("  Fuel ", 12.400m), Version: 0),
            CancellationToken.None);

        Assert.Equal(ExpenseChangeStatus.Saved, result.Status);
        Assert.Equal(new ExpenseDetails(_expense.Id, "Fuel", 12.40m, 0), result.Expense);
        Assert.Equal(jobVersion, _job.Version);
        Assert.Equal(0, _expense.Version);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
    }

    [Fact]
    public async Task An_unchanged_edit_with_an_older_version_is_still_changed_elsewhere()
    {
        _job.UpdateExpense(_expense.Id, "Fuel and oil", 15m);

        var result = await _handler.HandleAsync(
            new UpdateExpenseCommand(_job.Id, _expense.Id, new ExpenseInput("Fuel and oil", 15m), Version: 0),
            CancellationToken.None);

        Assert.Equal(ExpenseChangeStatus.ChangedElsewhere, result.Status);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
    }

    [Fact]
    public async Task A_save_that_loses_the_race_in_the_database_is_changed_elsewhere()
    {
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(false);

        var result = await _handler.HandleAsync(
            new UpdateExpenseCommand(_job.Id, _expense.Id, ValidInput(), 0),
            CancellationToken.None);

        Assert.Equal(ExpenseChangeStatus.ChangedElsewhere, result.Status);
        Assert.Null(result.Expense);
        Assert.Empty(result.Errors);
    }

    [Theory]
    [InlineData(JobStatus.Completed)]
    [InlineData(JobStatus.Canceled)]
    public async Task An_Expense_of_a_Completed_or_a_Canceled_Job_is_edited(JobStatus status)
    {
        if (status == JobStatus.Canceled)
        {
            _job.Cancel(new DateOnly(2026, 12, 15), TestDocumentDetails.Any);
        }
        else
        {
            _job.Complete(new DateOnly(2026, 12, 15));
        }

        var result = await _handler.HandleAsync(
            new UpdateExpenseCommand(_job.Id, _expense.Id, ValidInput(), 0),
            CancellationToken.None);

        Assert.Equal(ExpenseChangeStatus.Saved, result.Status);
        Assert.Equal(status, _job.Status);
        await _repository.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    private static ExpenseInput ValidInput() => new("Mulch", 30m);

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