using ServiceProvider.Infrastructure.Persistence;

namespace ServiceProvider.Infrastructure.Tests.Persistence;

/// <summary>
/// An Expense add that loses to a delete of its Job on another device (Story 6.1, Design Note 6.1-T1): the Expense INSERT
/// hits FK_Expenses_Jobs_JobId before the Jobs UPDATE, and the repository reports a lost save, as for a Visit add.
/// </summary>
public sealed partial class JobRepositoryTests
{
    [Fact]
    public async Task An_Expense_add_after_another_device_deleted_the_Job_returns_false_and_saves_nothing()
    {
        var provider = await SeedProviderAsync();
        var job = await SaveNewJobAsync(provider.Id);
        await using var first = await CreateContextAsync(provider.Id);
        await using var second = await CreateContextAsync(provider.Id);
        var firstRepository = new JobRepository(first);
        var secondRepository = new JobRepository(second);
        var firstCopy = (await firstRepository.FindAsync(job.Id, CancellationToken.None))!;
        var secondCopy = (await secondRepository.FindAsync(job.Id, CancellationToken.None))!;

        firstRepository.Remove(firstCopy);
        Assert.True(await firstRepository.SaveChangesAsync(CancellationToken.None));
        secondCopy.AddExpense("Mulch", 30m, DateTimeOffset.UtcNow);
        Assert.False(await secondRepository.SaveChangesAsync(CancellationToken.None));

        Assert.Null(await ReadAsync(provider.Id, job.Id));
        Assert.Equal(0, await CountExpensesAsync(provider.Id, job.Id));
    }
}