using System.Net;

using ServiceProvider.Api.Tests.TestSupport;

namespace ServiceProvider.Api.Tests.Controllers;

/// <summary>
/// An Expense edit or delete that loses the race to a delete of its Job on another device (Story 6.2, Design Note 6.2-T1):
/// the Job is deleted after this request has loaded it and just before its save, so the save is lost (409) and the Job is gone.
/// </summary>
public sealed partial class JobsControllerTests
{
    [Theory]
    [InlineData("edit")]
    [InlineData("delete")]
    public async Task An_Expense_change_that_loses_the_race_to_a_Job_delete_returns_409_and_the_Job_is_gone(string change)
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        var races = new JobRaces();
        using var factory = await RacingFactoryAsync(clock, races);
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var jobId = (await CreateJobWithVisitsAsync(client, provider, Visit(DayIn(clock, 1), "09:00:00", "10:00:00", "Spread mulch"))).GetProperty("id").GetGuid();
        var expenseId = await AddExpenseAsync(client, provider, jobId, "Mulch", 30m);
        races.BeforeSave = async () =>
        {
            using var deleted = await SendAsync(client, provider, HttpMethod.Delete, JobUrl(jobId));
            Assert.Equal(HttpStatusCode.NoContent, deleted.StatusCode);
        };

        using var response = change == "edit"
            ? await SendAsync(client, provider, HttpMethod.Put, ExpenseUrl(jobId, expenseId), new { name = "Red mulch", amount = 35m, version = 0 })
            : await SendAsync(client, provider, HttpMethod.Delete, ExpenseDeleteUrl(jobId, expenseId));

        await AssertChangedElsewhereAsync(response);
        using var read = await SendAsync(client, provider, HttpMethod.Get, JobUrl(jobId));
        await AssertNotFoundProblemAsync(read);
        Assert.Equal(0, await CountExpensesAsync(factory, jobId));
    }
}