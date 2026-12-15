using Microsoft.EntityFrameworkCore;

using ServiceProvider.Application.Jobs;
using ServiceProvider.Domain.Jobs;
using ServiceProvider.Infrastructure.Persistence;

namespace ServiceProvider.Infrastructure.Tests.Persistence;

/// <summary>
/// The Expenses of a Job in <see cref="JobRepository"/> (Story 6.1, Design Note 6.1-T1): they are saved and loaded with their
/// Job, the read lists them in the order added with their total and <see cref="JobDetails.HasExpenses"/>, the Job's version
/// guards two adds, and they go with their Job. An edit and a delete (Story 6.2, Design Note 6.2-T1): the read gives each
/// Expense's version, an edit keeps the order, a delete drops the total, and the Expense's and the Job's versions guard both.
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

    [Fact]
    public async Task The_read_gives_each_Expenses_version_0_for_a_new_one_and_1_after_an_edit()
    {
        var provider = await SeedProviderAsync();
        var job = await SaveNewJobAsync(provider.Id);
        var ids = await AddExpensesAsync(provider.Id, job.Id, ("Mulch", 30m), ("Fuel", 12.40m));

        await ChangeAsync(provider.Id, job.Id, stored => stored.UpdateExpense(ids[1], "Diesel", 15m));

        var details = await ReadAsync(provider.Id, job.Id);
        Assert.Equal(
            [new ExpenseDetails(ids[0], "Mulch", 30m, 0), new ExpenseDetails(ids[1], "Diesel", 15m, 1)],
            details.Expenses);
    }

    [Fact]
    public async Task An_edit_is_saved_keeps_the_order_changes_the_total_and_raises_the_Job_version_by_1()
    {
        var provider = await SeedProviderAsync();
        var job = await SaveNewJobAsync(provider.Id);
        var ids = await AddExpensesAsync(provider.Id, job.Id, ("Mulch", 30m), ("Fuel", 12.40m), ("Bags", 5m));
        var versionBefore = (await ReadAsync(provider.Id, job.Id)).Version;

        await ChangeAsync(provider.Id, job.Id, stored => stored.UpdateExpense(ids[0], "  Red  mulch ", 80.25m));

        var details = await ReadAsync(provider.Id, job.Id);
        Assert.Equal(ids, details.Expenses.Select(expense => expense.Id));
        Assert.Equal(
            [("Red  mulch", 80.25m), ("Fuel", 12.40m), ("Bags", 5m)],
            details.Expenses.Select(expense => (expense.Name, expense.Amount)));
        Assert.Equal(97.65m, details.ExpensesTotal);
        Assert.Equal(versionBefore + 1, details.Version);
    }

    [Fact]
    public async Task A_delete_removes_the_row_keeps_the_others_in_order_drops_the_total_and_raises_the_Job_version_by_1()
    {
        var provider = await SeedProviderAsync();
        var job = await SaveNewJobAsync(provider.Id);
        var ids = await AddExpensesAsync(provider.Id, job.Id, ("Mulch", 30m), ("Fuel", 12.40m), ("Bags", 5m));
        var versionBefore = (await ReadAsync(provider.Id, job.Id)).Version;

        await ChangeAsync(provider.Id, job.Id, stored => stored.RemoveExpense(ids[1]));

        var details = await ReadAsync(provider.Id, job.Id);
        Assert.Equal([ids[0], ids[2]], details.Expenses.Select(expense => expense.Id));
        Assert.Equal(35m, details.ExpensesTotal);
        Assert.True(details.HasExpenses);
        Assert.Equal(versionBefore + 1, details.Version);
        Assert.Equal(2, await CountExpensesAsync(provider.Id, job.Id));
    }

    [Fact]
    public async Task A_delete_of_the_last_Expense_leaves_none_a_total_of_0_and_no_expenses()
    {
        var provider = await SeedProviderAsync();
        var job = await SaveNewJobAsync(provider.Id);
        var ids = await AddExpensesAsync(provider.Id, job.Id, ("Mulch", 30m));

        await ChangeAsync(provider.Id, job.Id, stored => stored.RemoveExpense(ids[0]));

        var details = await ReadAsync(provider.Id, job.Id);
        Assert.Empty(details.Expenses);
        Assert.Equal(0m, details.ExpensesTotal);
        Assert.False(details.HasExpenses);
        Assert.Equal(0, await CountExpensesAsync(provider.Id, job.Id));
    }

    [Fact]
    public async Task An_edit_after_another_device_edited_the_same_Expense_returns_false_and_keeps_the_first_edit()
    {
        var provider = await SeedProviderAsync();
        var job = await SaveNewJobAsync(provider.Id);
        var ids = await AddExpensesAsync(provider.Id, job.Id, ("Mulch", 30m));
        await using var first = await CreateContextAsync(provider.Id);
        await using var second = await CreateContextAsync(provider.Id);
        var (firstRepository, firstCopy) = await FindTrackedAsync(first, job.Id);
        var (secondRepository, secondCopy) = await FindTrackedAsync(second, job.Id);

        firstCopy.UpdateExpense(ids[0], "First", 10m);
        Assert.True(await firstRepository.SaveChangesAsync(CancellationToken.None));
        secondCopy.UpdateExpense(ids[0], "Second", 20m);
        Assert.False(await secondRepository.SaveChangesAsync(CancellationToken.None));

        var details = await ReadAsync(provider.Id, job.Id);
        Assert.Equal([new ExpenseDetails(ids[0], "First", 10m, 1)], details.Expenses);
    }

    [Fact]
    public async Task An_edit_after_another_device_changed_the_Job_returns_false_and_saves_nothing()
    {
        var provider = await SeedProviderAsync();
        var job = await SaveNewJobAsync(provider.Id);
        var ids = await AddExpensesAsync(provider.Id, job.Id, ("Mulch", 30m), ("Fuel", 12.40m));
        await using var first = await CreateContextAsync(provider.Id);
        await using var second = await CreateContextAsync(provider.Id);
        var (firstRepository, firstCopy) = await FindTrackedAsync(first, job.Id);
        var (secondRepository, secondCopy) = await FindTrackedAsync(second, job.Id);

        // Another Expense of the same Job: only the Job's Version (decision B) orders the two saves.
        firstCopy.UpdateExpense(ids[1], "Diesel", 15m);
        Assert.True(await firstRepository.SaveChangesAsync(CancellationToken.None));
        secondCopy.UpdateExpense(ids[0], "Red mulch", 35m);
        Assert.False(await secondRepository.SaveChangesAsync(CancellationToken.None));

        var details = await ReadAsync(provider.Id, job.Id);
        Assert.Equal(
            [new ExpenseDetails(ids[0], "Mulch", 30m, 0), new ExpenseDetails(ids[1], "Diesel", 15m, 1)],
            details.Expenses);
    }

    [Fact]
    public async Task An_edit_after_another_device_deleted_the_Expense_returns_false_and_saves_nothing()
    {
        var provider = await SeedProviderAsync();
        var job = await SaveNewJobAsync(provider.Id);
        var ids = await AddExpensesAsync(provider.Id, job.Id, ("Mulch", 30m), ("Fuel", 12.40m));
        await using var first = await CreateContextAsync(provider.Id);
        await using var second = await CreateContextAsync(provider.Id);
        var (firstRepository, firstCopy) = await FindTrackedAsync(first, job.Id);
        var (secondRepository, secondCopy) = await FindTrackedAsync(second, job.Id);

        firstCopy.RemoveExpense(ids[0]);
        Assert.True(await firstRepository.SaveChangesAsync(CancellationToken.None));
        secondCopy.UpdateExpense(ids[0], "Red mulch", 35m);
        Assert.False(await secondRepository.SaveChangesAsync(CancellationToken.None));

        var details = await ReadAsync(provider.Id, job.Id);
        Assert.Equal([ids[1]], details.Expenses.Select(expense => expense.Id));
    }

    [Fact]
    public async Task A_delete_after_another_device_edited_the_Expense_returns_false_and_keeps_the_edit()
    {
        var provider = await SeedProviderAsync();
        var job = await SaveNewJobAsync(provider.Id);
        var ids = await AddExpensesAsync(provider.Id, job.Id, ("Mulch", 30m));
        await using var first = await CreateContextAsync(provider.Id);
        await using var second = await CreateContextAsync(provider.Id);
        var (firstRepository, firstCopy) = await FindTrackedAsync(first, job.Id);
        var (secondRepository, secondCopy) = await FindTrackedAsync(second, job.Id);

        firstCopy.UpdateExpense(ids[0], "Red mulch", 35m);
        Assert.True(await firstRepository.SaveChangesAsync(CancellationToken.None));
        secondCopy.RemoveExpense(ids[0]);
        Assert.False(await secondRepository.SaveChangesAsync(CancellationToken.None));

        var details = await ReadAsync(provider.Id, job.Id);
        Assert.Equal([new ExpenseDetails(ids[0], "Red mulch", 35m, 1)], details.Expenses);
    }

    [Fact]
    public async Task A_delete_after_another_device_deleted_the_same_Expense_returns_false()
    {
        var provider = await SeedProviderAsync();
        var job = await SaveNewJobAsync(provider.Id);
        var ids = await AddExpensesAsync(provider.Id, job.Id, ("Mulch", 30m), ("Fuel", 12.40m));
        await using var first = await CreateContextAsync(provider.Id);
        await using var second = await CreateContextAsync(provider.Id);
        var (firstRepository, firstCopy) = await FindTrackedAsync(first, job.Id);
        var (secondRepository, secondCopy) = await FindTrackedAsync(second, job.Id);

        firstCopy.RemoveExpense(ids[0]);
        Assert.True(await firstRepository.SaveChangesAsync(CancellationToken.None));
        secondCopy.RemoveExpense(ids[0]);
        Assert.False(await secondRepository.SaveChangesAsync(CancellationToken.None));

        var details = await ReadAsync(provider.Id, job.Id);
        Assert.Equal([ids[1]], details.Expenses.Select(expense => expense.Id));
        Assert.Equal(1, await CountExpensesAsync(provider.Id, job.Id));
    }

    [Fact]
    public async Task A_Job_edit_after_another_device_deleted_an_Expense_returns_false_and_keeps_the_delete()
    {
        var provider = await SeedProviderAsync();
        var job = await SaveNewJobAsync(provider.Id);
        var ids = await AddExpensesAsync(provider.Id, job.Id, ("Mulch", 30m));
        await using var first = await CreateContextAsync(provider.Id);
        await using var second = await CreateContextAsync(provider.Id);
        var (firstRepository, firstCopy) = await FindTrackedAsync(first, job.Id);
        var (secondRepository, secondCopy) = await FindTrackedAsync(second, job.Id);

        firstCopy.RemoveExpense(ids[0]);
        Assert.True(await firstRepository.SaveChangesAsync(CancellationToken.None));
        secondCopy.Update("Spread mulch", null);
        Assert.False(await secondRepository.SaveChangesAsync(CancellationToken.None));

        var details = await ReadAsync(provider.Id, job.Id);
        Assert.Equal("Fix kitchen sink", details.Description);
        Assert.Empty(details.Expenses);
    }

    [Fact]
    public async Task FindWithExpensesAsync_loads_the_Job_with_its_Expenses_and_without_its_Estimate_and_Invoice()
    {
        var provider = await SeedProviderAsync();
        var job = await SaveNewJobAsync(provider.Id);
        var ids = await AddExpensesAsync(provider.Id, job.Id, ("Mulch", 30m), ("Fuel", 12.40m));

        await using var dbContext = await CreateContextAsync(provider.Id);
        var found = (await new JobRepository(dbContext).FindWithExpensesAsync(job.Id, CancellationToken.None))!;

        Assert.Equal(job.Id, found.Id);
        Assert.Equal(ids, found.Expenses.OrderBy(expense => expense.Position).Select(expense => expense.Id));
        Assert.Null(found.Estimate);
        Assert.Null(found.Invoice);
    }

    [Fact]
    public async Task FindWithExpensesAsync_does_not_find_a_missing_Job_or_another_Providers_Job()
    {
        var provider = await SeedProviderAsync();
        var other = await SeedProviderAsync();
        var job = await SaveNewJobAsync(provider.Id);
        await AddExpensesAsync(provider.Id, job.Id, ("Mulch", 30m));

        await using var otherContext = await CreateContextAsync(other.Id);
        await using var ownerContext = await CreateContextAsync(provider.Id);

        Assert.Null(await new JobRepository(otherContext).FindWithExpensesAsync(job.Id, CancellationToken.None));
        Assert.Null(await new JobRepository(ownerContext).FindWithExpensesAsync(Guid.NewGuid(), CancellationToken.None));
    }

    [Fact]
    public async Task An_edit_and_a_delete_saved_through_FindWithExpensesAsync_raise_the_versions()
    {
        var provider = await SeedProviderAsync();
        var job = await SaveNewJobAsync(provider.Id);
        var ids = await AddExpensesAsync(provider.Id, job.Id, ("Mulch", 30m), ("Fuel", 12.40m));
        var versionBefore = (await ReadAsync(provider.Id, job.Id)).Version;

        await using (var editContext = await CreateContextAsync(provider.Id))
        {
            var (repository, copy) = await FindWithExpensesTrackedAsync(editContext, job.Id);
            Assert.True(copy.UpdateExpense(ids[0], "Red mulch", 35m));
            Assert.True(await repository.SaveChangesAsync(CancellationToken.None));
        }

        await using (var deleteContext = await CreateContextAsync(provider.Id))
        {
            var (repository, copy) = await FindWithExpensesTrackedAsync(deleteContext, job.Id);
            copy.RemoveExpense(ids[1]);
            Assert.True(await repository.SaveChangesAsync(CancellationToken.None));
        }

        var details = await ReadAsync(provider.Id, job.Id);
        Assert.Equal([new ExpenseDetails(ids[0], "Red mulch", 35m, 1)], details.Expenses);
        Assert.Equal(versionBefore + 2, details.Version);
    }

    [Fact]
    public async Task An_edit_through_FindWithExpensesAsync_after_another_device_edited_the_same_or_another_Expense_returns_false()
    {
        var provider = await SeedProviderAsync();
        var job = await SaveNewJobAsync(provider.Id);
        var ids = await AddExpensesAsync(provider.Id, job.Id, ("Mulch", 30m), ("Fuel", 12.40m));
        await using var first = await CreateContextAsync(provider.Id);
        await using var second = await CreateContextAsync(provider.Id);
        var (firstRepository, firstCopy) = await FindWithExpensesTrackedAsync(first, job.Id);
        var (secondRepository, secondCopy) = await FindWithExpensesTrackedAsync(second, job.Id);

        firstCopy.UpdateExpense(ids[1], "Diesel", 15m);
        Assert.True(await firstRepository.SaveChangesAsync(CancellationToken.None));
        secondCopy.UpdateExpense(ids[0], "Red mulch", 35m);
        Assert.False(await secondRepository.SaveChangesAsync(CancellationToken.None));

        var details = await ReadAsync(provider.Id, job.Id);
        Assert.Equal(
            [new ExpenseDetails(ids[0], "Mulch", 30m, 0), new ExpenseDetails(ids[1], "Diesel", 15m, 1)],
            details.Expenses);
    }

    [Fact]
    public async Task A_delete_through_FindWithExpensesAsync_after_another_device_edited_the_Expense_returns_false_and_keeps_the_edit()
    {
        var provider = await SeedProviderAsync();
        var job = await SaveNewJobAsync(provider.Id);
        var ids = await AddExpensesAsync(provider.Id, job.Id, ("Mulch", 30m));
        await using var first = await CreateContextAsync(provider.Id);
        await using var second = await CreateContextAsync(provider.Id);
        var (firstRepository, firstCopy) = await FindWithExpensesTrackedAsync(first, job.Id);
        var (secondRepository, secondCopy) = await FindWithExpensesTrackedAsync(second, job.Id);

        firstCopy.UpdateExpense(ids[0], "Red mulch", 35m);
        Assert.True(await firstRepository.SaveChangesAsync(CancellationToken.None));
        secondCopy.RemoveExpense(ids[0]);
        Assert.False(await secondRepository.SaveChangesAsync(CancellationToken.None));

        var details = await ReadAsync(provider.Id, job.Id);
        Assert.Equal([new ExpenseDetails(ids[0], "Red mulch", 35m, 1)], details.Expenses);
    }

    // Adds the Expenses one save each, as the add endpoint does, and returns their ids in the order added.
    private static async Task<List<Guid>> AddExpensesAsync(Guid providerId, Guid jobId, params (string Name, decimal Amount)[] expenses)
    {
        var ids = new List<Guid>();
        foreach (var (name, amount) in expenses)
        {
            await ChangeAsync(providerId, jobId, stored => ids.Add(stored.AddExpense(name, amount, DateTimeOffset.UtcNow).Id));
        }

        return ids;
    }

    // The Job loaded tracked in one device's context, as a handler loads it.
    private static async Task<(JobRepository Repository, Job Job)> FindTrackedAsync(AppDbContext dbContext, Guid jobId)
    {
        var repository = new JobRepository(dbContext);
        return (repository, (await repository.FindAsync(jobId, CancellationToken.None))!);
    }

    // The Job loaded tracked with only its Expenses, as the edit and delete handlers load it.
    private static async Task<(JobRepository Repository, Job Job)> FindWithExpensesTrackedAsync(AppDbContext dbContext, Guid jobId)
    {
        var repository = new JobRepository(dbContext);
        return (repository, (await repository.FindWithExpensesAsync(jobId, CancellationToken.None))!);
    }

    private static async Task<int> CountExpensesAsync(Guid providerId, Guid jobId)
    {
        await using var dbContext = await CreateContextAsync(providerId);
        return await dbContext.Database
            .SqlQuery<int>($"SELECT COUNT(*) AS [Value] FROM Expenses WHERE JobId = {jobId}")
            .SingleAsync();
    }
}