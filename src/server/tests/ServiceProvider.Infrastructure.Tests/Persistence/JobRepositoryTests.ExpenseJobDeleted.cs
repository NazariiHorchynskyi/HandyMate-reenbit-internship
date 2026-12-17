using ServiceProvider.Infrastructure.Persistence;

namespace ServiceProvider.Infrastructure.Tests.Persistence;

/// <summary>
/// An Expense edit or delete that loses to a delete of its Job on another device (Story 6.2, Design Note 6.2-T1): the cascade
/// has removed the Expense, so its UPDATE or DELETE affects no row, and the repository reports a lost save.
/// </summary>
public sealed partial class JobRepositoryTests
{
    [Theory]
    [InlineData("edit")]
    [InlineData("delete")]
    public async Task An_Expense_change_after_another_device_deleted_the_Job_returns_false_and_leaves_nothing(string change)
    {
        var provider = await SeedProviderAsync();
        var job = await SaveNewJobAsync(provider.Id);
        Guid expenseId = default;
        await ChangeAsync(provider.Id, job.Id, stored => expenseId = stored.AddExpense("Mulch", 30m, DateTimeOffset.UtcNow).Id);
        await using var first = await CreateContextAsync(provider.Id);
        await using var second = await CreateContextAsync(provider.Id);
        var firstRepository = new JobRepository(first);
        var secondRepository = new JobRepository(second);
        var firstCopy = (await firstRepository.FindAsync(job.Id, CancellationToken.None))!;
        var secondCopy = (await secondRepository.FindAsync(job.Id, CancellationToken.None))!;

        secondRepository.Remove(secondCopy);
        Assert.True(await secondRepository.SaveChangesAsync(CancellationToken.None));
        if (change == "edit")
        {
            firstCopy.UpdateExpense(expenseId, "Red mulch", 35m);
        }
        else
        {
            firstCopy.RemoveExpense(expenseId);
        }

        Assert.False(await firstRepository.SaveChangesAsync(CancellationToken.None));

        Assert.Null(await ReadAsync(provider.Id, job.Id));
        Assert.Equal(0, await CountExpensesAsync(provider.Id, job.Id));
    }
}