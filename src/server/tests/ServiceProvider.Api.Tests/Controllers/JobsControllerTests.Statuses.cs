using System.Net;
using System.Text;
using System.Text.Json;

using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

using ServiceProvider.Api.Errors;
using ServiceProvider.Api.Tests.TestSupport;
using ServiceProvider.Application.Providers;
using ServiceProvider.Domain.Jobs;
using ServiceProvider.Infrastructure.Persistence;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Api.Tests.Controllers;

/// <summary>
/// <c>POST /api/jobs/{id}/cancel</c> and <c>/move-to-active</c>, the status fields of <c>GET /api/jobs/{id}</c> and the
/// <c>job.locked</c> answer of the Visit actions (Story 3.5, Design Note 3.5-T1a, sections 4.2 and 4.3), with the isolation
/// between Providers. The Jobs are made through <c>POST /api/jobs</c>; a Completed Job is made in the database with
/// <see cref="Job.Complete"/>, because no endpoint completes a Job before Epic 8. The new actions answer <c>501</c> until
/// 3.5-T1b. The database tests run on the test SQL Server container (<see cref="SqlServerTestDatabase"/>).
/// </summary>
public sealed partial class JobsControllerTests
{
    private static readonly string[] JobPropertyNames =
        ["address", "canBeDeleted", "canceledOn", "createdOn", "customer", "description", "estimate", "expenses", "expensesTotal", "hasDraftDocuments", "hasExpenses", "id", "invoice", "paidOn", "status", "version", "visits"];

    public static TheoryData<string> LockedStatuses => new() { "Canceled", "Completed" };

    [Fact]
    public async Task Cancel_returns_200_with_the_Canceled_Job_canceledOn_today_version_plus_1_and_the_same_Visits()
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(clock);
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var created = await CreateJobWithVisitsAsync(
            client,
            provider,
            Visit(DayIn(clock, 1), "09:00:00", "10:00:00", "Inspect the leak"),
            Visit(DayIn(clock, 2), "09:00:00", "10:00:00", "Replace the valve"));
        var jobId = created.GetProperty("id").GetGuid();

        using var response = await SendAsync(client, provider, HttpMethod.Post, CancelUrl(jobId), new { version = 0 });

        var job = await AssertOkNoStoreAsync(response);
        Assert.Equal(JobPropertyNames, PropertyNames(job));
        Assert.Equal(jobId, job.GetProperty("id").GetGuid());
        Assert.Equal("Canceled", job.GetProperty("status").GetString());
        Assert.Equal(TodayIn(TimeZoneId, clock), job.GetProperty("canceledOn").GetString());
        Assert.Equal(JsonValueKind.Null, job.GetProperty("paidOn").ValueKind);
        Assert.Equal(1, job.GetProperty("version").GetInt32());
        Assert.Equal(created.GetProperty("visits").ToString(), job.GetProperty("visits").ToString());
        Assert.Equal(job.ToString(), (await GetJobAsync(client, provider, jobId)).ToString());
    }

    [Fact]
    public async Task MoveToActive_returns_200_with_the_Active_Job_without_canceledOn_version_plus_1_and_the_same_Visits()
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(clock);
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var created = await CreateJobWithVisitsAsync(
            client,
            provider,
            Visit(DayIn(clock, 1), "09:00:00", "10:00:00", "Inspect the leak"),
            Visit(DayIn(clock, 2), "09:00:00", "10:00:00", "Replace the valve"));
        var jobId = created.GetProperty("id").GetGuid();
        using (var canceled = await SendAsync(client, provider, HttpMethod.Post, CancelUrl(jobId), new { version = 0 }))
        {
            Assert.Equal(HttpStatusCode.OK, canceled.StatusCode);
        }

        using var response = await SendAsync(client, provider, HttpMethod.Post, MoveToActiveUrl(jobId), new { version = 1 });

        var job = await AssertOkNoStoreAsync(response);
        Assert.Equal(JobPropertyNames, PropertyNames(job));
        Assert.Equal("Active", job.GetProperty("status").GetString());
        Assert.Equal(JsonValueKind.Null, job.GetProperty("canceledOn").ValueKind);
        Assert.Equal(JsonValueKind.Null, job.GetProperty("paidOn").ValueKind);
        Assert.Equal(2, job.GetProperty("version").GetInt32());
        Assert.Equal(created.GetProperty("visits").ToString(), job.GetProperty("visits").ToString());
        Assert.Equal(job.ToString(), (await GetJobAsync(client, provider, jobId)).ToString());
    }

    [Fact]
    public async Task A_Job_can_be_canceled_again_after_it_was_moved_back_to_Active()
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(clock);
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var created = await CreateJobWithVisitsAsync(client, provider, Visit(DayIn(clock, 1), "09:00:00", "10:00:00", "Inspect the leak"));
        var jobId = created.GetProperty("id").GetGuid();
        using (await SendAsync(client, provider, HttpMethod.Post, CancelUrl(jobId), new { version = 0 }))
        {
        }

        using (await SendAsync(client, provider, HttpMethod.Post, MoveToActiveUrl(jobId), new { version = 1 }))
        {
        }

        using var again = await SendAsync(client, provider, HttpMethod.Post, CancelUrl(jobId), new { version = 2 });

        var job = await AssertOkNoStoreAsync(again);
        Assert.Equal("Canceled", job.GetProperty("status").GetString());
        Assert.Equal(3, job.GetProperty("version").GetInt32());
    }

    [Fact]
    public async Task Cancel_with_an_older_version_returns_409_and_changes_nothing()
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(clock);
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var created = await CreateJobWithVisitsAsync(client, provider, Visit(DayIn(clock, 1), "09:00:00", "10:00:00", "Inspect the leak"));
        var jobId = created.GetProperty("id").GetGuid();

        // A Visit added on another device raised the Job version to 1; this screen still holds version 0.
        using (var added = await SendAsync(client, provider, HttpMethod.Post, VisitsUrl(jobId), Visit(DayIn(clock, 2), "09:00:00", "10:00:00", "Fit the new tap")))
        {
            Assert.Equal(HttpStatusCode.Created, added.StatusCode);
        }

        var unchanged = await GetJobAsync(client, provider, jobId);
        using var stale = await SendAsync(client, provider, HttpMethod.Post, CancelUrl(jobId), new { version = 0 });

        await AssertChangedElsewhereAsync(stale);
        Assert.Equal(unchanged.ToString(), (await GetJobAsync(client, provider, jobId)).ToString());
    }

    [Fact]
    public async Task MoveToActive_with_an_older_version_returns_409_even_when_the_Job_is_no_longer_Canceled()
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(clock);
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var created = await CreateJobWithVisitsAsync(client, provider, Visit(DayIn(clock, 1), "09:00:00", "10:00:00", "Inspect the leak"));
        var jobId = created.GetProperty("id").GetGuid();
        using (await SendAsync(client, provider, HttpMethod.Post, CancelUrl(jobId), new { version = 0 }))
        {
        }

        using (await SendAsync(client, provider, HttpMethod.Post, MoveToActiveUrl(jobId), new { version = 1 }))
        {
        }

        var unchanged = await GetJobAsync(client, provider, jobId);

        // The stale screen shows a Canceled Job (version 1); the stale version is answered before the rule.
        using var stale = await SendAsync(client, provider, HttpMethod.Post, MoveToActiveUrl(jobId), new { version = 1 });

        await AssertChangedElsewhereAsync(stale);
        Assert.Equal(unchanged.ToString(), (await GetJobAsync(client, provider, jobId)).ToString());
    }

    [Fact]
    public async Task Cancel_of_a_Canceled_Job_returns_job_already_canceled_on_id_and_changes_nothing()
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(clock);
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var created = await CreateJobWithVisitsAsync(client, provider, Visit(DayIn(clock, 1), "09:00:00", "10:00:00", "Inspect the leak"));
        var jobId = created.GetProperty("id").GetGuid();
        using (var first = await SendAsync(client, provider, HttpMethod.Post, CancelUrl(jobId), new { version = 0 }))
        {
            Assert.Equal(HttpStatusCode.OK, first.StatusCode);
        }

        var canceled = await GetJobAsync(client, provider, jobId);
        using var again = await SendAsync(client, provider, HttpMethod.Post, CancelUrl(jobId), new { version = 1 });

        Assert.Equal([("id", ErrorCodes.JobAlreadyCanceled)], await AssertValidationFailedAsync(again));
        Assert.Equal(canceled.ToString(), (await GetJobAsync(client, provider, jobId)).ToString());
    }

    [Fact]
    public async Task Cancel_of_a_Completed_Job_returns_job_completed_locked_on_id_and_changes_nothing()
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(clock);
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var created = await CreateJobWithVisitsAsync(client, provider, Visit(DayIn(clock, 1), "09:00:00", "10:00:00", "Inspect the leak"));
        var jobId = created.GetProperty("id").GetGuid();
        await CompleteJobAsync(provider, jobId);
        var completed = await GetJobAsync(client, provider, jobId);

        using var response = await SendAsync(client, provider, HttpMethod.Post, CancelUrl(jobId), new { version = completed.GetProperty("version").GetInt32() });

        Assert.Equal([("id", ErrorCodes.JobCompletedLocked)], await AssertValidationFailedAsync(response));
        Assert.Equal(completed.ToString(), (await GetJobAsync(client, provider, jobId)).ToString());
    }

    [Fact]
    public async Task MoveToActive_of_an_Active_Job_returns_job_not_canceled_on_id_and_changes_nothing()
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(clock);
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var created = await CreateJobWithVisitsAsync(client, provider, Visit(DayIn(clock, 1), "09:00:00", "10:00:00", "Inspect the leak"));
        var jobId = created.GetProperty("id").GetGuid();

        using var response = await SendAsync(client, provider, HttpMethod.Post, MoveToActiveUrl(jobId), new { version = 0 });

        Assert.Equal([("id", ErrorCodes.JobNotCanceled)], await AssertValidationFailedAsync(response));
        await AssertJobUnchangedAsync(client, provider, created);
    }

    [Fact]
    public async Task MoveToActive_of_a_Completed_Job_returns_job_not_canceled_on_id_and_changes_nothing()
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(clock);
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var created = await CreateJobWithVisitsAsync(client, provider, Visit(DayIn(clock, 1), "09:00:00", "10:00:00", "Inspect the leak"));
        var jobId = created.GetProperty("id").GetGuid();
        await CompleteJobAsync(provider, jobId);
        var completed = await GetJobAsync(client, provider, jobId);

        using var response = await SendAsync(client, provider, HttpMethod.Post, MoveToActiveUrl(jobId), new { version = completed.GetProperty("version").GetInt32() });

        Assert.Equal([("id", ErrorCodes.JobNotCanceled)], await AssertValidationFailedAsync(response));
        Assert.Equal(completed.ToString(), (await GetJobAsync(client, provider, jobId)).ToString());
    }

    [Fact]
    public async Task The_read_returns_status_canceledOn_and_paidOn_for_a_Canceled_and_a_Completed_Job()
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(clock);
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var customerId = await CreateCustomerAsync(client, provider);
        var canceledId = await CreateJobAsync(client, provider, new { customerId, description = "Fix kitchen sink", visits = new[] { Visit(DayIn(clock, 1), "09:00:00", "10:00:00", "Inspect the leak") } });
        var completedId = await CreateJobAsync(client, provider, new { customerId, description = "Fix the gate", visits = new[] { Visit(DayIn(clock, 1), "11:00:00", "12:00:00", "Inspect the hinge") } });
        using (var canceled = await SendAsync(client, provider, HttpMethod.Post, CancelUrl(canceledId), new { version = 0 }))
        {
            Assert.Equal(HttpStatusCode.OK, canceled.StatusCode);
        }

        await CompleteJobAsync(provider, completedId, new DateOnly(2026, 11, 26));

        var readCanceled = await GetJobAsync(client, provider, canceledId);
        Assert.Equal(JobPropertyNames, PropertyNames(readCanceled));
        Assert.Equal("Canceled", readCanceled.GetProperty("status").GetString());
        Assert.Equal(TodayIn(TimeZoneId, clock), readCanceled.GetProperty("canceledOn").GetString());
        Assert.Equal(JsonValueKind.Null, readCanceled.GetProperty("paidOn").ValueKind);

        var readCompleted = await GetJobAsync(client, provider, completedId);
        Assert.Equal("Completed", readCompleted.GetProperty("status").GetString());
        Assert.Equal(JsonValueKind.Null, readCompleted.GetProperty("canceledOn").ValueKind);
        Assert.Equal("2026-11-26", readCompleted.GetProperty("paidOn").GetString());
        Assert.Equal(1, readCompleted.GetProperty("version").GetInt32());
    }

    [Theory]
    [MemberData(nameof(LockedStatuses))]
    public async Task AddVisit_to_a_Completed_or_Canceled_Job_returns_job_locked_on_jobId_and_changes_nothing(string status)
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(clock);
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var created = await CreateJobWithVisitsAsync(client, provider, Visit(DayIn(clock, 1), "09:00:00", "10:00:00", "Inspect the leak"));
        var locked = await LockJobAsync(client, provider, created, status);

        using var response = await SendAsync(client, provider, HttpMethod.Post, VisitsUrl(locked.GetProperty("id").GetGuid()), Visit(DayIn(clock, 2), "09:00:00", "10:00:00", "Fit the new tap"));

        Assert.Equal([("jobId", ErrorCodes.JobLocked)], await AssertValidationFailedAsync(response));
        await AssertJobUnchangedAsync(client, provider, locked);
    }

    [Theory]
    [MemberData(nameof(LockedStatuses))]
    public async Task AddVisit_to_a_locked_Job_with_5_Visits_returns_job_locked_not_too_many_visits(string status)
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(clock);
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var created = await CreateJobWithVisitsAsync(
            client,
            provider,
            [.. Enumerable.Range(1, 5).Select(day => Visit(DayIn(clock, day), "09:00:00", "10:00:00", $"Visit {day}"))]);
        var locked = await LockJobAsync(client, provider, created, status);

        using var response = await SendAsync(client, provider, HttpMethod.Post, VisitsUrl(locked.GetProperty("id").GetGuid()), Visit(DayIn(clock, 6), "09:00:00", "10:00:00", "A sixth"));

        Assert.Equal([("jobId", ErrorCodes.JobLocked)], await AssertValidationFailedAsync(response));
        await AssertJobUnchangedAsync(client, provider, locked);
    }

    [Theory]
    [MemberData(nameof(LockedStatuses))]
    public async Task UpdateVisit_of_a_Completed_or_Canceled_Job_returns_job_locked_on_jobId_and_changes_nothing(string status)
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(clock);
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var created = await CreateJobWithVisitsAsync(client, provider, Visit(DayIn(clock, 1), "09:00:00", "10:00:00", "Inspect the leak"));
        var visitId = VisitIdsOf(created)[0];
        var locked = await LockJobAsync(client, provider, created, status);

        using var response = await SendAsync(
            client,
            provider,
            HttpMethod.Put,
            VisitUrl(locked.GetProperty("id").GetGuid(), visitId),
            VisitWithVersion(DayIn(clock, 2), "09:00:00", "10:00:00", "Fit the new tap", 0));

        Assert.Equal([("jobId", ErrorCodes.JobLocked)], await AssertValidationFailedAsync(response));
        await AssertJobUnchangedAsync(client, provider, locked);
    }

    [Theory]
    [MemberData(nameof(LockedStatuses))]
    public async Task DeleteVisit_of_a_Completed_or_Canceled_Job_returns_job_locked_on_jobId_even_for_the_only_Visit_and_changes_nothing(string status)
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(clock);
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var created = await CreateJobWithVisitsAsync(client, provider, Visit(DayIn(clock, 1), "09:00:00", "10:00:00", "Inspect the leak"));
        var visitId = VisitIdsOf(created)[0];
        var locked = await LockJobAsync(client, provider, created, status);

        using var response = await SendAsync(client, provider, HttpMethod.Delete, VisitUrl(locked.GetProperty("id").GetGuid(), visitId));

        Assert.Equal([("jobId", ErrorCodes.JobLocked)], await AssertValidationFailedAsync(response));
        await AssertJobUnchangedAsync(client, provider, locked);
    }

    [Fact]
    public async Task The_Visits_of_a_Job_moved_back_to_Active_can_be_changed_again()
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(clock);
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var created = await CreateJobWithVisitsAsync(client, provider, Visit(DayIn(clock, 1), "09:00:00", "10:00:00", "Inspect the leak"));
        var jobId = created.GetProperty("id").GetGuid();
        using (var canceled = await SendAsync(client, provider, HttpMethod.Post, CancelUrl(jobId), new { version = 0 }))
        {
            Assert.Equal(HttpStatusCode.OK, canceled.StatusCode);
        }

        using (var reopened = await SendAsync(client, provider, HttpMethod.Post, MoveToActiveUrl(jobId), new { version = 1 }))
        {
            Assert.Equal(HttpStatusCode.OK, reopened.StatusCode);
        }

        using var added = await SendAsync(client, provider, HttpMethod.Post, VisitsUrl(jobId), Visit(DayIn(clock, 2), "09:00:00", "10:00:00", "Fit the new tap"));

        Assert.Equal(HttpStatusCode.Created, added.StatusCode);
    }

    [Fact]
    public async Task Another_Providers_Job_returns_the_same_404_as_a_missing_one_on_cancel_and_move_to_active_and_nothing_changes()
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(clock);
        using var client = factory.CreateClient();
        var providerA = await SignUpAsync(client);
        var providerB = await SignUpAsync(client);
        var jobOfA = await CreateJobWithVisitsAsync(client, providerA, Visit(DayIn(clock, 1), "09:00:00", "10:00:00", "Inspect the leak"));
        var jobId = jobOfA.GetProperty("id").GetGuid();

        using var missingCancel = await SendAsync(client, providerB, HttpMethod.Post, CancelUrl(Guid.NewGuid()), new { version = 0 });
        var missingBody = await AssertNotFoundProblemAsync(missingCancel);

        using var foreignCancel = await SendAsync(client, providerB, HttpMethod.Post, CancelUrl(jobId), new { version = 0 });
        Assert.Equal(missingBody, await AssertNotFoundProblemAsync(foreignCancel));

        using var missingMove = await SendAsync(client, providerB, HttpMethod.Post, MoveToActiveUrl(Guid.NewGuid()), new { version = 0 });
        Assert.Equal(missingBody, await AssertNotFoundProblemAsync(missingMove));

        using var foreignMove = await SendAsync(client, providerB, HttpMethod.Post, MoveToActiveUrl(jobId), new { version = 0 });
        Assert.Equal(missingBody, await AssertNotFoundProblemAsync(foreignMove));

        await AssertJobUnchangedAsync(client, providerA, jobOfA);
    }

    [Fact]
    public async Task Cancel_sends_nothing_to_the_Customer()
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        var emailSender = new RecordingEmailSender();
        using var factory = new ApiFactory(
            emailSender: emailSender,
            connectionString: await SqlServerTestDatabase.GetConnectionStringAsync(),
            configureServices: services => services.AddSingleton<TimeProvider>(clock));
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var created = await CreateJobWithVisitsAsync(client, provider, Visit(DayIn(clock, 1), "09:00:00", "10:00:00", "Inspect the leak"));
        var sentBefore = emailSender.Sent.Count;

        using var response = await SendAsync(client, provider, HttpMethod.Post, CancelUrl(created.GetProperty("id").GetGuid()), new { version = 0 });

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal(sentBefore, emailSender.Sent.Count);
    }

    // Passes with the stub already: the fallback authorization policy answers before any action runs.
    [Theory]
    [InlineData("/api/jobs/00000000-0000-0000-0000-000000000001/cancel")]
    [InlineData("/api/jobs/00000000-0000-0000-0000-000000000001/move-to-active")]
    public async Task No_token_returns_401_on_the_status_actions(string path)
    {
        using var factory = ApiFactory.Shared();
        using var client = factory.CreateClient();
        using var request = new HttpRequestMessage(HttpMethod.Post, path)
        {
            Content = new StringContent("""{"version":0}""", Encoding.UTF8, "application/json"),
        };

        using var response = await client.SendAsync(request);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        using var problem = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.Equal(ErrorCodes.Unauthorized, problem.RootElement.GetProperty("code").GetString());
    }

    // The four tests below pass with the stub already: model binding refuses the body before the action runs.
    [Theory]
    [InlineData("cancel")]
    [InlineData("move-to-active")]
    public async Task A_status_action_without_the_version_is_refused_and_changes_nothing(string action)
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(clock);
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var job = await CreateJobWithVisitsAsync(client, provider, Visit(DayIn(clock, 1), "09:00:00", "10:00:00", "Inspect the leak"));

        using var response = await SendAsync(client, provider, HttpMethod.Post, $"{JobsUrl}/{job.GetProperty("id").GetGuid()}/{action}", new { });

        await AssertUnreadableBodyAsync(response);
        await AssertJobUnchangedAsync(client, provider, job);
    }

    [Theory]
    [InlineData("cancel")]
    [InlineData("move-to-active")]
    public async Task A_status_action_with_the_version_as_a_string_is_refused_and_changes_nothing(string action)
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(clock);
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var job = await CreateJobWithVisitsAsync(client, provider, Visit(DayIn(clock, 1), "09:00:00", "10:00:00", "Inspect the leak"));

        using var response = await SendAsync(client, provider, HttpMethod.Post, $"{JobsUrl}/{job.GetProperty("id").GetGuid()}/{action}", new { version = "0" });

        await AssertUnreadableBodyAsync(response);
        await AssertJobUnchangedAsync(client, provider, job);
    }

    private static string CancelUrl(Guid jobId) => $"{JobsUrl}/{jobId}/cancel";

    private static string MoveToActiveUrl(Guid jobId) => $"{JobsUrl}/{jobId}/move-to-active";

    private static async Task AssertChangedElsewhereAsync(HttpResponseMessage response)
    {
        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
        Assert.Equal(ApiProblems.ContentType, response.Content.Headers.ContentType?.MediaType);
        Assert.Equal(ErrorCodes.ChangedElsewhere, (await ReadJsonAsync(response)).GetProperty("code").GetString());
    }

    /// <summary>
    /// Makes the Job Canceled through the API, or Completed in the database, and returns it as the API reads it. A
    /// Completed Job is made with <see cref="Job.Complete"/>, because no endpoint completes a Job before Epic 8.
    /// </summary>
    internal static async Task<JsonElement> LockJobAsync(HttpClient client, SignedUpProvider provider, JsonElement created, string status)
    {
        var jobId = created.GetProperty("id").GetGuid();
        if (status == "Canceled")
        {
            using var canceled = await SendAsync(client, provider, HttpMethod.Post, CancelUrl(jobId), new { version = created.GetProperty("version").GetInt32() });
            Assert.Equal(HttpStatusCode.OK, canceled.StatusCode);
        }
        else
        {
            await CompleteJobAsync(provider, jobId);
        }

        var locked = await GetJobAsync(client, provider, jobId);
        Assert.Equal(status, locked.GetProperty("status").GetString());
        return locked;
    }

    /// <summary>Completes the Provider's Job in the database with <see cref="Job.Complete"/>, through a context that knows the current Provider.</summary>
    private static async Task CompleteJobAsync(SignedUpProvider provider, Guid jobId, DateOnly? paidOn = null)
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseSqlServer(await SqlServerTestDatabase.GetConnectionStringAsync())
            .Options;
        await using var dbContext = new AppDbContext(options, new FixedCurrentProvider(provider.Id));
        var job = await dbContext.Jobs.SingleAsync(each => each.Id == jobId);
        job.Complete(paidOn ?? new DateOnly(2026, 11, 26));
        await dbContext.SaveChangesAsync();
    }

    private sealed record FixedCurrentProvider(Guid? ProviderId) : ICurrentProvider;
}