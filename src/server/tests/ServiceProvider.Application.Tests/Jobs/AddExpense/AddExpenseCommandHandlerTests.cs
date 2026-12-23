using NSubstitute;

using ServiceProvider.Application.Jobs;
using ServiceProvider.Application.Jobs.AddExpense;
using ServiceProvider.Domain;
using ServiceProvider.Domain.Jobs;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Application.Tests.Jobs.AddExpense;

/// <summary>
/// Adding an Expense to a Job (Story 6.1, Design Note 6.1-T1): validation before the Job is loaded, not found, the limit of
/// 20, one save that raises the Job's version, and a lost save as changed elsewhere. The Job's status does not matter.
/// </summary>
public sealed class AddExpenseCommandHandlerTests
{
    private static readonly DateTimeOffset UtcNow = new(2026, 12, 14, 18, 0, 0, TimeSpan.Zero);
    private static readonly VisitInput FirstVisit = new(new DateOnly(2026, 12, 15), new TimeOnly(9, 0), new TimeOnly(11, 30), "Spread mulch");

    private readonly IJobRepository _repository = Substitute.For<IJobRepository>();
    private readonly AddExpenseCommandHandler _handler;
    private Job _job = null!;

    public AddExpenseCommandHandlerTests()
    {
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(true);
        _handler = new AddExpenseCommandHandler(_repository, new FixedTimeProvider(UtcNow));
        Given();
    }

    [Fact]
    public async Task Adds_the_Expense_to_the_found_Job_saves_once_and_answers_the_Expense_with_the_Job_version_raised()
    {
        var result = await _handler.HandleAsync(new AddExpenseCommand(_job.Id, new ExpenseInput("  Mulch ", 45.50m)), CancellationToken.None);

        Assert.Equal(ExpenseChangeStatus.Saved, result.Status);
        var added = Assert.Single(_job.Expenses);
        Assert.Equal(new ExpenseDetails(added.Id, "Mulch", 45.50m, 0), result.Expense);
        Assert.Empty(result.Errors);
        Assert.Equal(1, _job.Version);
        await _repository.Received(1).FindAsync(_job.Id, Arg.Any<CancellationToken>());
        await _repository.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task The_new_Expense_gets_a_version_7_id_made_from_the_clock()
    {
        var result = await _handler.HandleAsync(new AddExpenseCommand(_job.Id, ValidInput()), CancellationToken.None);

        Assert.Equal(ExpenseChangeStatus.Saved, result.Status);
        Assert.Equal(7, result.Expense!.Id.Version);
        Assert.Equal(UtcNow, GuidV7.TimeOf(result.Expense.Id));
    }

    [Fact]
    public async Task Invalid_input_returns_every_error_and_loads_and_saves_nothing()
    {
        var result = await _handler.HandleAsync(new AddExpenseCommand(_job.Id, new ExpenseInput(" ", 0m)), CancellationToken.None);

        Assert.Equal(ExpenseChangeStatus.Invalid, result.Status);
        Assert.Null(result.Expense);
        Assert.Equal(
            [
                new JobError(ExpenseErrorCodes.NameRequired, "name"),
                new JobError(ExpenseErrorCodes.AmountOutOfRange, "amount"),
            ],
            result.Errors);
        await _repository.DidNotReceiveWithAnyArgs().FindAsync(default, default);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
        Assert.Empty(_job.Expenses);
    }

    [Fact]
    public async Task A_missing_or_another_Providers_Job_is_not_found_and_saves_nothing()
    {
        var result = await _handler.HandleAsync(new AddExpenseCommand(Guid.NewGuid(), ValidInput()), CancellationToken.None);

        Assert.Equal(ExpenseChangeStatus.NotFound, result.Status);
        Assert.Null(result.Expense);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
        Assert.Empty(_job.Expenses);
    }

    [Fact]
    public async Task A_21st_Expense_is_too_many_on_expenses_and_saves_nothing()
    {
        GivenExpenses(20);
        var versionAtTwenty = _job.Version;

        var result = await _handler.HandleAsync(new AddExpenseCommand(_job.Id, ValidInput()), CancellationToken.None);

        Assert.Equal(ExpenseChangeStatus.Invalid, result.Status);
        Assert.Equal([new JobError(ExpenseErrorCodes.TooMany, "expenses")], result.Errors);
        Assert.Equal(20, _job.Expenses.Count);
        Assert.Equal(versionAtTwenty, _job.Version);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
    }

    [Fact]
    public async Task The_20th_Expense_is_saved()
    {
        GivenExpenses(19);

        var result = await _handler.HandleAsync(new AddExpenseCommand(_job.Id, ValidInput()), CancellationToken.None);

        Assert.Equal(ExpenseChangeStatus.Saved, result.Status);
        Assert.Equal(20, _job.Expenses.Count);
    }

    [Fact]
    public async Task A_save_that_loses_the_race_in_the_database_is_changed_elsewhere()
    {
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(false);

        var result = await _handler.HandleAsync(new AddExpenseCommand(_job.Id, ValidInput()), CancellationToken.None);

        Assert.Equal(ExpenseChangeStatus.ChangedElsewhere, result.Status);
        Assert.Null(result.Expense);
        Assert.Empty(result.Errors);
    }

    [Theory]
    [InlineData(JobStatus.Completed)]
    [InlineData(JobStatus.Canceled)]
    public async Task An_Expense_is_added_to_a_Completed_or_a_Canceled_Job(JobStatus status)
    {
        if (status == JobStatus.Canceled)
        {
            _job.Cancel(new DateOnly(2026, 12, 14), TestDocumentDetails.Any);
        }
        else
        {
            _job.Complete(new DateOnly(2026, 12, 14));
        }

        var result = await _handler.HandleAsync(new AddExpenseCommand(_job.Id, ValidInput()), CancellationToken.None);

        Assert.Equal(ExpenseChangeStatus.Saved, result.Status);
        Assert.Single(_job.Expenses);
        await _repository.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    private static ExpenseInput ValidInput() => new("Fuel", 12.40m);

    private void GivenExpenses(int count)
    {
        for (var index = 0; index < count; index++)
        {
            _job.AddExpense($"Expense {index + 1}", 1m, UtcNow);
        }
    }

    /// <summary>Builds a Job of one Visit and lets the repository find it.</summary>
    private void Given()
    {
        _job = Job.Create(Guid.NewGuid(), Guid.NewGuid(), UtcNow, "America/Chicago", null, "Spread mulch", [FirstVisit]);
        _repository.FindAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>())
            .Returns(call => call.Arg<Guid>() == _job.Id ? _job : null);
    }
}