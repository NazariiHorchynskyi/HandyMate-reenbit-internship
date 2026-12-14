using Microsoft.EntityFrameworkCore;

using ServiceProvider.Application.Jobs;
using ServiceProvider.Infrastructure.Persistence;

namespace ServiceProvider.Infrastructure.Tests.Persistence;

/// <summary>
/// The Expenses of a Job in <see cref="JobRepository"/> (Story 6.1, Design Note 6.1-T1): they are saved and loaded with their
/// Job, the read lists them in the order added with their total and <see cref="JobDetails.HasExpenses"/>, the Job's version
/// guards two adds, and they go with their Job.
/// </summary>
public sealed partial class JobRepositoryTests
{
    [Fact]
    public async Task The_read_lists_the_Expenses_in_the_order_added_with_their_total_and_says_the_Job_has_expenses()
    {
        var provider = await SeedProviderAsync();
        var job = await SaveNewJobAsync(provider.Id);
        await ChangeAsync(provider.Id, job.Id, stored => stored.AddExpense("Mulch", 30m, DateTimeOffset.UtcNow));
        await ChangeAsync(provider.Id, job.Id, stored => stored.AddExpense("Fuel", 12.40m, DateTimeOffset.UtcNow));
        await ChangeAsync(provider.Id, job.Id, stored => stored.AddExpense("Bags", 5.05m, DateTimeOffset.UtcNow));

        var details = await ReadAsync(provider.Id, job.Id);

        Assert.Equal(
            [("Mulch", 30m), ("Fuel", 12.40m), ("Bags", 5.05m)],
            details.Expenses.Select(expense => (expense.Name, expense.Amount)));
        Assert.Equal(3, details.Expenses.Select(expense => expense.Id).Distinct().Count());
        Assert.Equal(47.45m, details.ExpensesTotal);
        Assert.True(details.HasExpenses);
        Assert.Equal(3, details.Version);
    }

    [Fact]
    public async Task The_read_of_a_Job_without_Expenses_has_none_a_total_of_0_and_no_expenses()
    {
        var provider = await SeedProviderAsync();
        var job = await SaveNewJobAsync(provider.Id);

        var details = await ReadAsync(provider.Id, job.Id);

        Assert.Empty(details.Expenses);
        Assert.Equal(0m, details.ExpensesTotal);
        Assert.False(details.HasExpenses);
    }

    [Fact]
    public async Task The_Expenses_of_a_Job_are_loaded_with_it_for_a_change()
    {
        var provider = await SeedProviderAsync();
        var job = await SaveNewJobAsync(provider.Id);
        await ChangeAsync(provider.Id, job.Id, stored => stored.AddExpense("Mulch", 30m, DateTimeOffset.UtcNow));

        await using var dbContext = await CreateContextAsync(provider.Id);
        var found = (await new JobRepository(dbContext).FindAsync(job.Id, CancellationToken.None))!;

        Assert.Equal([("Mulch", 30m)], found.Expenses.Select(expense => (expense.Name, expense.Amount)));
        Assert.Equal(job.Id, Assert.Single(found.Expenses).JobId);
    }

    [Fact]
    public async Task An_Expense_add_after_another_add_to_the_same_Job_returns_false_and_saves_nothing()
    {
        var provider = await SeedProviderAsync();
        var job = await SaveNewJobAsync(provider.Id);
        await using var first = await CreateContextAsync(provider.Id);
        await using var second = await CreateContextAsync(provider.Id);
        var firstRepository = new JobRepository(first);
        var secondRepository = new JobRepository(second);
        var firstCopy = (await firstRepository.FindAsync(job.Id, CancellationToken.None))!;
        var secondCopy = (await secondRepository.FindAsync(job.Id, CancellationToken.None))!;

        firstCopy.AddExpense("First", 10m, DateTimeOffset.UtcNow);
        Assert.True(await firstRepository.SaveChangesAsync(CancellationToken.None));
        secondCopy.AddExpense("Second", 20m, DateTimeOffset.UtcNow);
        Assert.False(await secondRepository.SaveChangesAsync(CancellationToken.None));

        var details = await ReadAsync(provider.Id, job.Id);
        Assert.Equal(["First"], details.Expenses.Select(expense => expense.Name));
        Assert.Equal(1, details.Version);
    }

    [Fact]
    public async Task A_Job_edit_after_another_device_added_an_Expense_returns_false_and_keeps_the_Expense()
    {
        var provider = await SeedProviderAsync();
        var job = await SaveNewJobAsync(provider.Id);
        await using var first = await CreateContextAsync(provider.Id);
        await using var second = await CreateContextAsync(provider.Id);
        var firstRepository = new JobRepository(first);
        var secondRepository = new JobRepository(second);
        var firstCopy = (await firstRepository.FindAsync(job.Id, CancellationToken.None))!;
        var secondCopy = (await secondRepository.FindAsync(job.Id, CancellationToken.None))!;

        firstCopy.AddExpense("Mulch", 30m, DateTimeOffset.UtcNow);
        Assert.True(await firstRepository.SaveChangesAsync(CancellationToken.None));
        secondCopy.Update("Spread mulch", null);
        Assert.False(await secondRepository.SaveChangesAsync(CancellationToken.None));

        var details = await ReadAsync(provider.Id, job.Id);
        Assert.Equal("Fix kitchen sink", details.Description);
        Assert.Equal(["Mulch"], details.Expenses.Select(expense => expense.Name));
    }

    [Fact]
    public async Task Remove_and_save_delete_the_Job_with_its_Expenses()
    {
        var provider = await SeedProviderAsync();
        var job = await SaveNewJobAsync(provider.Id);
        await ChangeAsync(provider.Id, job.Id, stored => stored.AddExpense("Mulch", 30m, DateTimeOffset.UtcNow));
        Assert.Equal(1, await CountExpensesAsync(provider.Id, job.Id));

        await using (var dbContext = await CreateContextAsync(provider.Id))
        {
            var repository = new JobRepository(dbContext);
            repository.Remove((await repository.FindAsync(job.Id, CancellationToken.None))!);
            Assert.True(await repository.SaveChangesAsync(CancellationToken.None));
        }

        Assert.Null(await ReadAsync(provider.Id, job.Id));
        Assert.Equal(0, await CountExpensesAsync(provider.Id, job.Id));
    }

    [Fact]
    public async Task Another_Providers_Job_is_not_read_with_its_Expenses()
    {
        var provider = await SeedProviderAsync();
        var other = await SeedProviderAsync();
        var job = await SaveNewJobAsync(provider.Id);
        await ChangeAsync(provider.Id, job.Id, stored => stored.AddExpense("Mulch", 30m, DateTimeOffset.UtcNow));

        Assert.Null(await ReadAsync(other.Id, job.Id));
    }

    private static async Task<int> CountExpensesAsync(Guid providerId, Guid jobId)
    {
        await using var dbContext = await CreateContextAsync(providerId);
        return await dbContext.Database
            .SqlQuery<int>($"SELECT COUNT(*) AS [Value] FROM Expenses WHERE JobId = {jobId}")
            .SingleAsync();
    }
}