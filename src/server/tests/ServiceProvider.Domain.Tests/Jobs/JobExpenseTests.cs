using ServiceProvider.Domain.Jobs;

namespace ServiceProvider.Domain.Tests.Jobs;

/// <summary>
/// Adding an Expense to a Job (Story 6.1, Design Note 6.1-T1): the name and amount rules, the order, the limit of 20, the
/// Job's version and the Job's status, which does not matter.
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
            job.Cancel(Today);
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
    public void A_new_Job_has_no_Expenses()
    {
        Assert.Empty(NewJob().Expenses);
    }

    private static Job NewJob() =>
        Job.Create(ProviderId, CustomerId, UtcNow, Chicago, null, "Spread mulch", [TodayVisit]);
}