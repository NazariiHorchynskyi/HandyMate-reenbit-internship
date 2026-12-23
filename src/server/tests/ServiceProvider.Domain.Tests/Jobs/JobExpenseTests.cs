using ServiceProvider.Domain.Jobs;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Domain.Tests.Jobs;

/// <summary>
/// Adding an Expense to a Job (Story 6.1, Design Note 6.1-T1): the name and amount rules, the order, the limit of 20, the
/// Job's version and the Job's status, which does not matter. Editing and removing one (Story 6.2, Design Note 6.2-T1): the
/// same rules, the Expense's and the Job's versions, the order kept, and the Job's status, which does not matter either.
/// </summary>
public sealed class JobExpenseTests
{
    private const string Chicago = "America/Chicago";

    // U+2028 (Unicode line separator): a line break that is neither CR nor LF.
    private const string LineSeparator = "\u2028";

    private static readonly Guid ProviderId = Guid.NewGuid();
    private static readonly Guid CustomerId = Guid.NewGuid();
    private static readonly DateTimeOffset UtcNow = new(2026, 12, 14, 18, 0, 0, TimeSpan.Zero);
    private static readonly DateOnly Today = new(2026, 12, 14);
    private static readonly VisitInput TodayVisit = new(Today, new TimeOnly(9, 0), new TimeOnly(10, 0), "Replace the valve");

    [Fact]
    public void AddExpense_returns_the_new_Expense_with_its_own_version_7_id_the_Jobs_id_a_trimmed_name_and_the_amount()
    {
        var job = NewJob();

        var expense = job.AddExpense("  Mulch  and fuel \n", 45.50m, UtcNow);

        Assert.NotEqual(Guid.Empty, expense.Id);
        Assert.Equal(7, expense.Id.Version);
        Assert.Equal(job.Id, expense.JobId);
        Assert.Equal(("Mulch  and fuel", 45.50m), (expense.Name, expense.Amount));
        Assert.Equal([expense], job.Expenses);
    }

    [Fact]
    public void AddExpense_keeps_the_order_the_Expenses_were_added_in()
    {
        var job = NewJob();

        var first = job.AddExpense("Mulch", 30m, UtcNow);
        var second = job.AddExpense("Fuel", 12.40m, UtcNow);
        var third = job.AddExpense("Bags", 5m, UtcNow);

        Assert.Equal([first.Id, second.Id, third.Id], job.Expenses.Select(each => each.Id));
        Assert.True(first.Position < second.Position && second.Position < third.Position);
        Assert.Equal(3, job.Expenses.Select(each => each.Id).Distinct().Count());
    }

    [Fact]
    public void AddExpense_raises_the_Job_version_by_1_each_time()
    {
        var job = NewJob();

        job.AddExpense("Mulch", 30m, UtcNow);
        Assert.Equal(1, job.Version);

        job.AddExpense("Fuel", 12.40m, UtcNow);
        Assert.Equal(2, job.Version);
    }

    [Fact]
    public void AddExpense_takes_a_name_of_100_characters()
    {
        var job = NewJob();

        var expense = job.AddExpense(new string('n', 100), 1m, UtcNow);

        Assert.Equal(100, expense.Name.Length);
    }

    [Theory]
    [InlineData("0.01")]
    [InlineData("999999.99")]
    [InlineData("80.250")]
    public void AddExpense_takes_an_amount_from_1_cent_to_999999_99(string amount)
    {
        var job = NewJob();

        var expense = job.AddExpense("Mulch", decimal.Parse(amount, System.Globalization.CultureInfo.InvariantCulture), UtcNow);

        Assert.Single(job.Expenses);
        Assert.Equal(decimal.Parse(amount, System.Globalization.CultureInfo.InvariantCulture), expense.Amount);
    }

    // 80.250m equals 80.25m by value, so only the text shows the scale: without the rounding to 2 places it reads "80.250".
    [Fact]
    public void AddExpense_stores_an_amount_of_80_250_at_2_decimal_places_as_80_25()
    {
        var job = NewJob();

        var expense = job.AddExpense("Mulch", 80.250m, UtcNow);

        Assert.Equal("80.25", expense.Amount.ToString(System.Globalization.CultureInfo.InvariantCulture));
    }

    public static TheoryData<string, decimal> BrokenExpenses => new()
    {
        { "", 10m },
        { "   ", 10m },
        { new string('n', 101), 10m },
        { "Mulch" + LineSeparator + "and fuel", 10m },
        { "Mulch\nand fuel", 10m },
        { "Mulch", 0m },
        { "Mulch", 0.00m },
        { "Mulch", -1.00m },
        { "Mulch", 1_000_000.00m },
        { "Mulch", 1.005m },
    };

    [Theory]
    [MemberData(nameof(BrokenExpenses))]
    public void AddExpense_with_a_broken_value_throws_an_ArgumentException_and_changes_nothing(string name, decimal amount)
    {
        var job = NewJob();

        Assert.Throws<ArgumentException>(() => job.AddExpense(name, amount, UtcNow));

        Assert.Empty(job.Expenses);
        Assert.Equal(0, job.Version);
    }

    [Fact]
    public void AddExpense_makes_the_20th_Expense_and_refuses_the_21st_with_TooManyExpenses_and_changes_nothing()
    {
        var job = NewJob();
        for (var count = 0; count < 19; count++)
        {
            job.AddExpense($"Expense {count + 1}", 1m, UtcNow);
        }

        job.AddExpense("Expense 20", 1m, UtcNow);
        Assert.Equal(ExpenseRules.MaxExpenses, job.Expenses.Count);
        var versionAtTwenty = job.Version;

        var exception = Assert.Throws<ExpenseRuleException>(() => job.AddExpense("Expense 21", 1m, UtcNow));

        Assert.Equal(ExpenseRule.TooManyExpenses, exception.Rule);
        Assert.Equal(20, job.Expenses.Count);
        Assert.Equal(versionAtTwenty, job.Version);
    }

    [Fact]
    public void AddExpense_checks_the_values_before_the_limit()
    {
        var job = NewJob();
        for (var count = 0; count < 20; count++)
        {
            job.AddExpense($"Expense {count + 1}", 1m, UtcNow);
        }

        Assert.Throws<ArgumentException>(() => job.AddExpense(" ", 1m, UtcNow));
    }

    [Theory]
    [InlineData(JobStatus.Completed)]
    [InlineData(JobStatus.Canceled)]
    public void AddExpense_works_on_a_Completed_and_a_Canceled_Job(JobStatus status)
    {
        var job = NewJob();
        if (status == JobStatus.Canceled)
        {
            job.Cancel(Today, TestDocumentDetails.Any);
        }
        else
        {
            job.Complete(Today);
        }

        var versionBefore = job.Version;

        var expense = job.AddExpense("Fuel", 12.40m, UtcNow);

        Assert.Equal(status, job.Status);
        Assert.Equal([expense], job.Expenses);
        Assert.Equal(versionBefore + 1, job.Version);
    }

    [Fact]
    public void A_new_Expense_has_version_0()
    {
        var expense = NewJob().AddExpense("Mulch", 30m, UtcNow);

        Assert.Equal(0, expense.Version);
    }

    [Fact]
    public void UpdateExpense_replaces_the_name_and_the_amount_trims_the_name_and_keeps_the_id_the_Job_and_the_position()
    {
        var job = NewJob();
        var first = job.AddExpense("Mulch", 30m, UtcNow);
        var second = job.AddExpense("Fuel", 12.40m, UtcNow);
        var third = job.AddExpense("Bags", 5m, UtcNow);
        var position = second.Position;

        job.UpdateExpense(second.Id, "  Diesel  fuel \n", 80.25m);

        Assert.Equal(("Diesel  fuel", 80.25m), (second.Name, second.Amount));
        Assert.Equal(job.Id, second.JobId);
        Assert.Equal(position, second.Position);
        Assert.Equal([first.Id, second.Id, third.Id], job.Expenses.Select(each => each.Id));
        Assert.Equal(("Mulch", 30m), (first.Name, first.Amount));
        Assert.Equal(("Bags", 5m), (third.Name, third.Amount));
    }

    [Fact]
    public void UpdateExpense_raises_that_Expenses_version_and_the_Job_version_by_1_each_time_and_leaves_the_other_Expenses()
    {
        var job = NewJob();
        var edited = job.AddExpense("Mulch", 30m, UtcNow);
        var other = job.AddExpense("Fuel", 12.40m, UtcNow);
        var jobVersion = job.Version;

        job.UpdateExpense(edited.Id, "Mulch", 31m);
        Assert.Equal(1, edited.Version);
        Assert.Equal(jobVersion + 1, job.Version);

        job.UpdateExpense(edited.Id, "Mulch", 32m);
        Assert.Equal(2, edited.Version);
        Assert.Equal(jobVersion + 2, job.Version);

        Assert.Equal(0, other.Version);
        Assert.Equal(("Fuel", 12.40m), (other.Name, other.Amount));
    }

    [Theory]
    [InlineData("Mulch", 30)]
    [InlineData("  Mulch \n", 30.000)]
    public void UpdateExpense_with_the_stored_name_and_amount_after_trimming_and_rounding_returns_false_and_changes_no_version(string name, double amount)
    {
        var job = NewJob();
        var expense = job.AddExpense("Mulch", 30m, UtcNow);
        var jobVersion = job.Version;

        var changed = job.UpdateExpense(expense.Id, name, (decimal)amount);

        Assert.False(changed);
        Assert.Equal(0, expense.Version);
        Assert.Equal(jobVersion, job.Version);
        Assert.Equal(("Mulch", 30m), (expense.Name, expense.Amount));
    }

    [Fact]
    public void UpdateExpense_with_a_different_name_or_amount_returns_true()
    {
        var job = NewJob();
        var expense = job.AddExpense("Mulch", 30m, UtcNow);

        Assert.True(job.UpdateExpense(expense.Id, "Mulch", 30.01m));
        Assert.True(job.UpdateExpense(expense.Id, "Red mulch", 30.01m));
        Assert.Equal(2, expense.Version);
    }

    [Fact]
    public void UpdateExpense_stores_the_amount_at_2_decimal_places()
    {
        var job = NewJob();
        var expense = job.AddExpense("Mulch", 30m, UtcNow);

        job.UpdateExpense(expense.Id, "Mulch", 80.250m);

        Assert.Equal(80.25m, expense.Amount);
        Assert.Equal("80.25", expense.Amount.ToString(System.Globalization.CultureInfo.InvariantCulture));
    }

    [Theory]
    [InlineData("0.01")]
    [InlineData("999999.99")]
    public void UpdateExpense_takes_an_amount_from_1_cent_to_999999_99_and_a_name_of_100_characters(string amount)
    {
        var job = NewJob();
        var expense = job.AddExpense("Mulch", 30m, UtcNow);
        var value = decimal.Parse(amount, System.Globalization.CultureInfo.InvariantCulture);

        job.UpdateExpense(expense.Id, new string('n', 100), value);

        Assert.Equal((new string('n', 100), value), (expense.Name, expense.Amount));
    }

    [Theory]
    [MemberData(nameof(BrokenExpenses))]
    public void UpdateExpense_with_a_broken_value_throws_an_ArgumentException_and_changes_nothing(string name, decimal amount)
    {
        var job = NewJob();
        var expense = job.AddExpense("Mulch", 30m, UtcNow);
        var jobVersion = job.Version;

        Assert.Throws<ArgumentException>(() => job.UpdateExpense(expense.Id, name, amount));

        Assert.Equal(("Mulch", 30m), (expense.Name, expense.Amount));
        Assert.Equal(0, expense.Version);
        Assert.Equal(jobVersion, job.Version);
    }

    [Fact]
    public void UpdateExpense_with_an_id_that_is_not_an_Expense_of_the_Job_throws_an_ArgumentException_and_changes_nothing()
    {
        var job = NewJob();
        var expense = job.AddExpense("Mulch", 30m, UtcNow);
        var otherJobs = NewJob().AddExpense("Fuel", 12.40m, UtcNow);
        var jobVersion = job.Version;

        Assert.Throws<ArgumentException>(() => job.UpdateExpense(Guid.NewGuid(), "Bags", 5m));
        Assert.Throws<ArgumentException>(() => job.UpdateExpense(otherJobs.Id, "Bags", 5m));

        Assert.Equal(("Mulch", 30m), (expense.Name, expense.Amount));
        Assert.Equal(jobVersion, job.Version);
    }

    [Fact]
    public void RemoveExpense_removes_that_Expense_only_keeps_the_others_positions_and_raises_the_Job_version_by_1()
    {
        var job = NewJob();
        var first = job.AddExpense("Mulch", 30m, UtcNow);
        var second = job.AddExpense("Fuel", 12.40m, UtcNow);
        var third = job.AddExpense("Bags", 5m, UtcNow);
        var positions = (first.Position, third.Position);
        var jobVersion = job.Version;

        job.RemoveExpense(second.Id);

        Assert.Equal([first.Id, third.Id], job.Expenses.Select(each => each.Id));
        Assert.Equal(positions, (first.Position, third.Position));
        Assert.Equal(jobVersion + 1, job.Version);
    }

    [Fact]
    public void RemoveExpense_removes_the_only_Expense()
    {
        var job = NewJob();
        var expense = job.AddExpense("Mulch", 30m, UtcNow);

        job.RemoveExpense(expense.Id);

        Assert.Empty(job.Expenses);
        Assert.Equal(2, job.Version);
    }

    [Fact]
    public void RemoveExpense_with_an_id_that_is_not_an_Expense_of_the_Job_throws_an_ArgumentException_and_changes_nothing()
    {
        var job = NewJob();
        var expense = job.AddExpense("Mulch", 30m, UtcNow);
        var jobVersion = job.Version;

        Assert.Throws<ArgumentException>(() => job.RemoveExpense(Guid.NewGuid()));

        job.RemoveExpense(expense.Id);
        Assert.Throws<ArgumentException>(() => job.RemoveExpense(expense.Id));

        Assert.Empty(job.Expenses);
        Assert.Equal(jobVersion + 1, job.Version);
    }

    [Fact]
    public void An_Expense_added_after_a_removal_goes_after_the_highest_position_left()
    {
        var job = NewJob();
        var first = job.AddExpense("Mulch", 30m, UtcNow);
        var second = job.AddExpense("Fuel", 12.40m, UtcNow);
        job.RemoveExpense(first.Id);

        var added = job.AddExpense("Bags", 5m, UtcNow);

        Assert.True(added.Position > second.Position);
        Assert.Equal([second.Id, added.Id], job.Expenses.Select(each => each.Id));
    }

    [Theory]
    [InlineData(JobStatus.Completed)]
    [InlineData(JobStatus.Canceled)]
    public void UpdateExpense_and_RemoveExpense_work_on_a_Completed_and_a_Canceled_Job(JobStatus status)
    {
        var job = NewJob();
        var edited = job.AddExpense("Mulch", 30m, UtcNow);
        var removed = job.AddExpense("Fuel", 12.40m, UtcNow);
        if (status == JobStatus.Canceled)
        {
            job.Cancel(Today, TestDocumentDetails.Any);
        }
        else
        {
            job.Complete(Today);
        }

        var versionBefore = job.Version;

        job.UpdateExpense(edited.Id, "Mulch and bags", 35m);
        job.RemoveExpense(removed.Id);

        Assert.Equal(status, job.Status);
        Assert.Equal([edited], job.Expenses);
        Assert.Equal(("Mulch and bags", 35m, 1), (edited.Name, edited.Amount, edited.Version));
        Assert.Equal(versionBefore + 2, job.Version);
    }

    [Fact]
    public void A_new_Job_has_no_Expenses()
    {
        Assert.Empty(NewJob().Expenses);
    }

    private static Job NewJob() =>
        Job.Create(ProviderId, CustomerId, UtcNow, Chicago, null, "Spread mulch", [TodayVisit]);
}