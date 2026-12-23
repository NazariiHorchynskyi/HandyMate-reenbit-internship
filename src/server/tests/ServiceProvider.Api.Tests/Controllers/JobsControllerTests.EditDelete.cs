using System.Net;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;

using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

using ServiceProvider.Api.Errors;
using ServiceProvider.Api.Tests.TestSupport;
using ServiceProvider.Application.Jobs;
using ServiceProvider.Domain.Jobs;
using ServiceProvider.Infrastructure.Persistence;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Api.Tests.Controllers;

/// <summary>
/// <c>PUT /api/jobs/{id}</c> and <c>DELETE /api/jobs/{id}</c>, and the delete facts of <c>GET /api/jobs/{id}</c> (Story 3.6,
/// Design Note 3.6-T1), with the isolation between Providers. The database tests run on the test SQL Server container
/// (<see cref="SqlServerTestDatabase"/>).
/// </summary>
public sealed partial class JobsControllerTests
{
    [Fact]
    public async Task Edit_returns_200_with_the_new_values_version_plus_1_and_the_same_Customer_and_Visits()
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

        using var response = await SendAsync(
            client,
            provider,
            HttpMethod.Put,
            JobUrl(jobId),
            new { description = "  Replace the water heater ", address = " 40  Oak Ave, Unit #2 ", version = 0 });

        var job = await AssertOkNoStoreAsync(response);
        Assert.Equal(JobPropertyNames, PropertyNames(job));
        Assert.Equal(jobId, job.GetProperty("id").GetGuid());
        Assert.Equal("Replace the water heater", job.GetProperty("description").GetString());
        Assert.Equal("40 Oak Ave, Unit #2", job.GetProperty("address").GetString());
        Assert.Equal(1, job.GetProperty("version").GetInt32());
        Assert.Equal("Active", job.GetProperty("status").GetString());
        Assert.Equal(created.GetProperty("createdOn").GetString(), job.GetProperty("createdOn").GetString());
        Assert.Equal(created.GetProperty("customer").ToString(), job.GetProperty("customer").ToString());
        Assert.Equal(created.GetProperty("visits").ToString(), job.GetProperty("visits").ToString());
        Assert.True(job.GetProperty("canBeDeleted").GetBoolean());
        Assert.Equal(job.ToString(), (await GetJobAsync(client, provider, jobId)).ToString());
    }

    [Fact]
    public async Task Edit_with_an_empty_address_clears_it()
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(clock);
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var customerId = await CreateCustomerAsync(client, provider);
        var jobId = await CreateJobAsync(client, provider, new { customerId, address = "12 Main St", description = "Fix kitchen sink", visits = new[] { Visit(DayIn(clock, 1), "09:00:00", "10:00:00", "Inspect the leak") } });

        using var response = await SendAsync(client, provider, HttpMethod.Put, JobUrl(jobId), new { description = "Fix kitchen sink", address = "  ", version = 0 });

        var job = await AssertOkNoStoreAsync(response);
        Assert.Equal(JsonValueKind.Null, job.GetProperty("address").ValueKind);
    }

    public static TheoryData<string?, string?, (string Field, string Code)[]> InvalidEdits => new()
    {
        { null, null, [("description", ErrorCodes.JobDescriptionRequired)] },
        { "   ", null, [("description", ErrorCodes.JobDescriptionRequired)] },
        { new string('d', 101), null, [("description", ErrorCodes.JobDescriptionTooLong)] },
        { "Fix\nsink", null, [("description", ErrorCodes.JobDescriptionInvalid)] },
        { "Fix kitchen sink", new string('a', 251), [("address", ErrorCodes.JobAddressTooLong)] },
        { "Fix kitchen sink", "12 Main St @ the back", [("address", ErrorCodes.JobAddressInvalid)] },
        { "", "12 Main St @ Apt 4", [("description", ErrorCodes.JobDescriptionRequired), ("address", ErrorCodes.JobAddressInvalid)] },
    };

    [Theory]
    [MemberData(nameof(InvalidEdits))]
    public async Task Edit_with_invalid_fields_returns_every_error_and_changes_nothing(string? description, string? address, (string Field, string Code)[] expected)
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(clock);
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var created = await CreateJobWithVisitsAsync(client, provider, Visit(DayIn(clock, 1), "09:00:00", "10:00:00", "Inspect the leak"));

        using var response = await SendAsync(client, provider, HttpMethod.Put, JobUrl(created.GetProperty("id").GetGuid()), new { description, address, version = 0 });

        Assert.Equal(expected, await AssertValidationFailedAsync(response));
        await AssertJobUnchangedAsync(client, provider, created);
    }

    [Fact]
    public async Task Edit_with_invalid_fields_of_a_missing_Job_is_still_validation_failed()
    {
        // The fields are checked before anything is loaded: the answer does not tell whether the Job exists.
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(clock);
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);

        using var response = await SendAsync(client, provider, HttpMethod.Put, JobUrl(Guid.NewGuid()), new { description = "", version = 0 });

        Assert.Equal([("description", ErrorCodes.JobDescriptionRequired)], await AssertValidationFailedAsync(response));
    }

    [Fact]
    public async Task Edit_with_an_older_version_returns_409_and_changes_nothing()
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
        using var stale = await SendAsync(client, provider, HttpMethod.Put, JobUrl(jobId), new { description = "Replace the water heater", version = 0 });

        await AssertChangedElsewhereAsync(stale);
        Assert.Equal(unchanged.ToString(), (await GetJobAsync(client, provider, jobId)).ToString());
    }

    [Theory]
    [InlineData("Canceled", ErrorCodes.JobLocked)]
    [InlineData("Completed", ErrorCodes.JobCompletedLocked)]
    public async Task Edit_of_a_Canceled_or_Completed_Job_returns_its_lock_code_on_id_and_changes_nothing(string status, string code)
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(clock);
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var created = await CreateJobWithVisitsAsync(client, provider, Visit(DayIn(clock, 1), "09:00:00", "10:00:00", "Inspect the leak"));
        var locked = await LockJobAsync(client, provider, created, status);

        using var response = await SendAsync(
            client,
            provider,
            HttpMethod.Put,
            JobUrl(locked.GetProperty("id").GetGuid()),
            new { description = "Replace the water heater", version = locked.GetProperty("version").GetInt32() });

        Assert.Equal([("id", code)], await AssertValidationFailedAsync(response));
        await AssertJobUnchangedAsync(client, provider, locked);
    }

    [Fact]
    public async Task Delete_returns_204_removes_the_Job_and_its_Visits_and_keeps_the_Customer()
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
        var customerId = created.GetProperty("customer").GetProperty("id").GetGuid();

        using var response = await SendAsync(client, provider, HttpMethod.Delete, JobUrl(jobId));

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.True(response.Headers.CacheControl?.NoStore);
        using (var read = await SendAsync(client, provider, HttpMethod.Get, JobUrl(jobId)))
        {
            await AssertNotFoundProblemAsync(read);
        }

        using var customer = await SendAsync(client, provider, HttpMethod.Get, $"{CustomersUrl}/{customerId}");
        Assert.Equal(HttpStatusCode.OK, customer.StatusCode);
        Assert.Equal(customerId, (await ReadJsonAsync(customer)).GetProperty("id").GetGuid());
    }

    [Fact]
    public async Task Delete_of_a_Job_with_a_Draft_Estimate_returns_204_and_removes_the_Estimate_too_and_its_number_is_not_used_again()
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(clock);
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var first = await CreateJobWithVisitsAsync(client, provider, Visit(DayIn(clock, 1), "09:00:00", "10:00:00", "Inspect the leak"));
        var firstId = first.GetProperty("id").GetGuid();
        using var created = await SendAsync(client, provider, HttpMethod.Post, EstimatesOf(firstId), UntaxedEstimateBody());
        var estimateId = (await ReadJsonAsync(created)).GetProperty("id").GetGuid();
        using (var read = await SendAsync(client, provider, HttpMethod.Get, JobUrl(firstId)))
        {
            var job = await ReadJsonAsync(read);
            Assert.True(job.GetProperty("canBeDeleted").GetBoolean());
            Assert.True(job.GetProperty("hasDraftDocuments").GetBoolean());
        }

        using var response = await SendAsync(client, provider, HttpMethod.Delete, JobUrl(firstId));

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        using (var gone = await SendAsync(client, provider, HttpMethod.Get, EstimateUrl(estimateId)))
        {
            await AssertNotFoundProblemAsync(gone);
        }

        var second = await CreateJobWithVisitsAsync(client, provider, Visit(DayIn(clock, 1), "09:00:00", "10:00:00", "Inspect the leak"));
        using var next = await SendAsync(client, provider, HttpMethod.Post, EstimatesOf(second.GetProperty("id").GetGuid()), UntaxedEstimateBody());
        Assert.Equal("E-0002", (await ReadJsonAsync(next)).GetProperty("number").GetString());
    }

    [Theory]
    [InlineData("Approved")]
    [InlineData("NotApproved")]
    public async Task Delete_of_a_Job_whose_Estimate_the_Customer_answered_returns_the_delete_guard_code_on_id_and_deletes_nothing(string status)
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(clock);
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var created = await CreateJobWithVisitsAsync(client, provider, Visit(DayIn(clock, 1), "09:00:00", "10:00:00", "Inspect the leak"));
        var jobId = created.GetProperty("id").GetGuid();
        using var estimate = await SendAsync(client, provider, HttpMethod.Post, EstimatesOf(jobId), UntaxedEstimateBody());
        var estimateId = (await ReadJsonAsync(estimate)).GetProperty("id").GetGuid();
        // Nothing sets these two statuses yet (Story 4.6), so the row is changed the way the Customer's answer will.
        await using (var scope = factory.Services.CreateAsyncScope())
        {
            var dbContext = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            await dbContext.Database.ExecuteSqlAsync($"UPDATE Estimates SET Status = {status} WHERE Id = {estimateId}");
        }

        using (var read = await SendAsync(client, provider, HttpMethod.Get, JobUrl(jobId)))
        {
            Assert.False((await ReadJsonAsync(read)).GetProperty("canBeDeleted").GetBoolean());
        }

        using var response = await SendAsync(client, provider, HttpMethod.Delete, JobUrl(jobId));

        Assert.Equal([("id", ErrorCodes.JobCannotBeDeleted)], await AssertValidationFailedAsync(response));
        using var estimateStill = await SendAsync(client, provider, HttpMethod.Get, EstimateUrl(estimateId));
        Assert.Equal(HttpStatusCode.OK, estimateStill.StatusCode);
        using var jobStill = await SendAsync(client, provider, HttpMethod.Get, JobUrl(jobId));
        Assert.Equal(HttpStatusCode.OK, jobStill.StatusCode);
    }

    [Theory]
    [InlineData("Canceled", ErrorCodes.JobLocked)]
    [InlineData("Completed", ErrorCodes.JobCompletedLocked)]
    public async Task Delete_of_a_Canceled_or_Completed_Job_returns_its_lock_code_on_id_and_deletes_nothing(string status, string code)
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(clock);
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var created = await CreateJobWithVisitsAsync(client, provider, Visit(DayIn(clock, 1), "09:00:00", "10:00:00", "Inspect the leak"));
        var locked = await LockJobAsync(client, provider, created, status);

        using var response = await SendAsync(client, provider, HttpMethod.Delete, JobUrl(locked.GetProperty("id").GetGuid()));

        Assert.Equal([("id", code)], await AssertValidationFailedAsync(response));
        await AssertJobUnchangedAsync(client, provider, locked);
    }

    [Fact]
    public async Task A_missing_deleted_or_another_Providers_Job_returns_the_same_404_on_edit_and_delete_and_nothing_changes()
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(clock);
        using var client = factory.CreateClient();
        var providerA = await SignUpAsync(client);
        var providerB = await SignUpAsync(client);
        var jobOfA = await CreateJobWithVisitsAsync(client, providerA, Visit(DayIn(clock, 1), "09:00:00", "10:00:00", "Inspect the leak"));
        var jobId = jobOfA.GetProperty("id").GetGuid();
        var deletedJob = await CreateJobWithVisitsAsync(client, providerB, Visit(DayIn(clock, 1), "09:00:00", "10:00:00", "Inspect the leak"));
        var deletedId = deletedJob.GetProperty("id").GetGuid();
        using (var deleted = await SendAsync(client, providerB, HttpMethod.Delete, JobUrl(deletedId)))
        {
            Assert.Equal(HttpStatusCode.NoContent, deleted.StatusCode);
        }

        var edit = new { description = "Replace the water heater", version = 0 };
        using var missingEdit = await SendAsync(client, providerB, HttpMethod.Put, JobUrl(Guid.NewGuid()), edit);
        var missingBody = await AssertNotFoundProblemAsync(missingEdit);

        foreach (var id in new[] { jobId, deletedId })
        {
            using var foreignEdit = await SendAsync(client, providerB, HttpMethod.Put, JobUrl(id), edit);
            Assert.Equal(missingBody, await AssertNotFoundProblemAsync(foreignEdit));
        }

        foreach (var id in new[] { Guid.NewGuid(), jobId, deletedId })
        {
            using var delete = await SendAsync(client, providerB, HttpMethod.Delete, JobUrl(id));
            Assert.Equal(missingBody, await AssertNotFoundProblemAsync(delete));
        }

        await AssertJobUnchangedAsync(client, providerA, jobOfA);
    }

    [Fact]
    public async Task The_read_says_only_an_Active_Job_can_be_deleted_and_never_has_draft_documents_or_expenses()
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(clock);
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var active = await CreateJobWithVisitsAsync(client, provider, Visit(DayIn(clock, 1), "09:00:00", "10:00:00", "Inspect the leak"));
        var canceled = await LockJobAsync(client, provider, await CreateJobWithVisitsAsync(client, provider, Visit(DayIn(clock, 1), "11:00:00", "12:00:00", "Inspect the hinge")), "Canceled");
        var completed = await LockJobAsync(client, provider, await CreateJobWithVisitsAsync(client, provider, Visit(DayIn(clock, 1), "13:00:00", "14:00:00", "Inspect the roof")), "Completed");

        var readActive = await GetJobAsync(client, provider, active.GetProperty("id").GetGuid());

        Assert.True(active.GetProperty("canBeDeleted").GetBoolean());
        Assert.True(readActive.GetProperty("canBeDeleted").GetBoolean());
        Assert.False(canceled.GetProperty("canBeDeleted").GetBoolean());
        Assert.False(completed.GetProperty("canBeDeleted").GetBoolean());
        Assert.All(new[] { active, readActive, canceled, completed }, job =>
        {
            Assert.False(job.GetProperty("hasDraftDocuments").GetBoolean());
            Assert.False(job.GetProperty("hasExpenses").GetBoolean());
        });
    }

    // Passes with the stub already: the fallback authorization policy answers before any action runs.
    [Theory]
    [InlineData("PUT")]
    [InlineData("DELETE")]
    public async Task No_token_returns_401_on_edit_and_delete(string method)
    {
        using var factory = ApiFactory.Shared();
        using var client = factory.CreateClient();
        using var request = new HttpRequestMessage(new HttpMethod(method), "/api/jobs/00000000-0000-0000-0000-000000000001")
        {
            Content = method == "PUT" ? new StringContent("""{"description":"Fix kitchen sink","version":0}""", Encoding.UTF8, "application/json") : null,
        };

        using var response = await client.SendAsync(request);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        using var problem = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.Equal(ErrorCodes.Unauthorized, problem.RootElement.GetProperty("code").GetString());
    }

    // The two tests below pass with the stub already: model binding refuses the body before the action runs.
    [Fact]
    public async Task Edit_without_the_version_is_refused_and_changes_nothing()
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(clock);
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var job = await CreateJobWithVisitsAsync(client, provider, Visit(DayIn(clock, 1), "09:00:00", "10:00:00", "Inspect the leak"));

        using var response = await SendAsync(client, provider, HttpMethod.Put, JobUrl(job.GetProperty("id").GetGuid()), new { description = "Replace the water heater" });

        await AssertUnreadableBodyAsync(response);
        await AssertJobUnchangedAsync(client, provider, job);
    }

    [Fact]
    public async Task Edit_with_the_version_as_a_string_is_refused_and_changes_nothing()
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(clock);
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var job = await CreateJobWithVisitsAsync(client, provider, Visit(DayIn(clock, 1), "09:00:00", "10:00:00", "Inspect the leak"));

        using var response = await SendAsync(client, provider, HttpMethod.Put, JobUrl(job.GetProperty("id").GetGuid()), new { description = "Replace the water heater", version = "0" });

        await AssertUnreadableBodyAsync(response);
        await AssertJobUnchangedAsync(client, provider, job);
    }

    [Fact]
    public async Task Edit_without_an_address_clears_it()
    {
        // PUT replaces the whole card: a missing address is no address, as on create.
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(clock);
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var customerId = await CreateCustomerAsync(client, provider);
        var jobId = await CreateJobAsync(client, provider, new { customerId, address = "12 Main St", description = "Fix kitchen sink", visits = new[] { Visit(DayIn(clock, 1), "09:00:00", "10:00:00", "Inspect the leak") } });

        using var response = await SendAsync(client, provider, HttpMethod.Put, JobUrl(jobId), new { description = "Fix kitchen sink", version = 0 });

        var job = await AssertOkNoStoreAsync(response);
        Assert.Equal(JsonValueKind.Null, job.GetProperty("address").ValueKind);
        Assert.Equal(JsonValueKind.Null, (await GetJobAsync(client, provider, jobId)).GetProperty("address").ValueKind);
    }

    [Fact]
    public async Task Edit_with_a_null_body_is_refused_and_changes_nothing()
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(clock);
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var job = await CreateJobWithVisitsAsync(client, provider, Visit(DayIn(clock, 1), "09:00:00", "10:00:00", "Inspect the leak"));
        using var request = new HttpRequestMessage(HttpMethod.Put, JobUrl(job.GetProperty("id").GetGuid()))
        {
            Content = new StringContent("null", Encoding.UTF8, "application/json"),
        };
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", provider.AccessToken);

        using var response = await client.SendAsync(request);

        await AssertUnreadableBodyAsync(response);
        await AssertJobUnchangedAsync(client, provider, job);
    }

    [Fact]
    public async Task An_edit_that_loses_the_race_to_a_Visit_added_on_another_device_returns_409_and_changes_nothing()
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        var races = new JobRaces();
        using var factory = await RacingFactoryAsync(clock, races);
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var created = await CreateJobWithVisitsAsync(client, provider, Visit(DayIn(clock, 1), "09:00:00", "10:00:00", "Inspect the leak"));
        var jobId = created.GetProperty("id").GetGuid();
        races.BeforeSave = () => AddVisitAsync(client, provider, jobId, DayIn(clock, 2));

        using var response = await SendAsync(client, provider, HttpMethod.Put, JobUrl(jobId), new { description = "Replace the water heater", version = 0 });

        await AssertChangedElsewhereAsync(response);
        var job = await GetJobAsync(client, provider, jobId);
        Assert.Equal("Fix kitchen sink", job.GetProperty("description").GetString());
        Assert.Equal(2, job.GetProperty("visits").GetArrayLength());
        Assert.Equal(1, job.GetProperty("version").GetInt32());
    }

    [Theory]
    [InlineData("add")]
    [InlineData("edit")]
    public async Task A_delete_that_loses_the_race_to_a_Visit_change_on_another_device_returns_409_and_keeps_the_Job(string change)
    {
        // A Visit edit raises only the Visit's version, an add only the Job's: both are checked by the DELETEs of one save.
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        var races = new JobRaces();
        using var factory = await RacingFactoryAsync(clock, races);
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var created = await CreateJobWithVisitsAsync(client, provider, Visit(DayIn(clock, 1), "09:00:00", "10:00:00", "Inspect the leak"));
        var jobId = created.GetProperty("id").GetGuid();
        var visitId = created.GetProperty("visits")[0].GetProperty("id").GetGuid();
        races.BeforeSave = change == "add"
            ? () => AddVisitAsync(client, provider, jobId, DayIn(clock, 2))
            : () => EditVisitAsync(client, provider, jobId, visitId, DayIn(clock, 1));

        using var response = await SendAsync(client, provider, HttpMethod.Delete, JobUrl(jobId));

        await AssertChangedElsewhereAsync(response);
        var job = await GetJobAsync(client, provider, jobId);
        Assert.Equal(change == "add" ? 2 : 1, job.GetProperty("visits").GetArrayLength());
        Assert.Contains(job.GetProperty("visits").EnumerateArray(), visit => visit.GetProperty("purpose").GetString() == "Fit the new tap");
    }

    [Fact]
    public async Task An_edit_whose_Job_is_deleted_on_another_device_right_after_the_save_returns_404()
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        var races = new JobRaces();
        using var factory = await RacingFactoryAsync(clock, races);
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var created = await CreateJobWithVisitsAsync(client, provider, Visit(DayIn(clock, 1), "09:00:00", "10:00:00", "Inspect the leak"));
        var jobId = created.GetProperty("id").GetGuid();
        races.BeforeReadBack = async () =>
        {
            using var deleted = await SendAsync(client, provider, HttpMethod.Delete, JobUrl(jobId));
            Assert.Equal(HttpStatusCode.NoContent, deleted.StatusCode);
        };

        using var response = await SendAsync(client, provider, HttpMethod.Put, JobUrl(jobId), new { description = "Replace the water heater", version = 0 });

        await AssertNotFoundProblemAsync(response);
        using var read = await SendAsync(client, provider, HttpMethod.Get, JobUrl(jobId));
        await AssertNotFoundProblemAsync(read);
    }

    private static string JobUrl(Guid jobId) => $"{JobsUrl}/{jobId}";

    private static async Task AddVisitAsync(HttpClient client, SignedUpProvider provider, Guid jobId, string date)
    {
        using var added = await SendAsync(client, provider, HttpMethod.Post, VisitsUrl(jobId), Visit(date, "09:00:00", "10:00:00", "Fit the new tap"));
        Assert.Equal(HttpStatusCode.Created, added.StatusCode);
    }

    private static async Task EditVisitAsync(HttpClient client, SignedUpProvider provider, Guid jobId, Guid visitId, string date)
    {
        using var edited = await SendAsync(
            client,
            provider,
            HttpMethod.Put,
            $"{VisitsUrl(jobId)}/{visitId}",
            new { date, startTime = "09:00:00", endTime = "10:00:00", purpose = "Fit the new tap", version = 0 });
        Assert.Equal(HttpStatusCode.OK, edited.StatusCode);
    }

    /// <summary>
    /// The database factory with the Job repository wrapped, so a test can run another device's request at one point inside
    /// a Job action (<see cref="JobRaces"/>).
    /// </summary>
    private static async Task<ApiFactory> RacingFactoryAsync(TimeProvider clock, JobRaces races) => new(
        connectionString: await SqlServerTestDatabase.GetConnectionStringAsync(),
        configureServices: services =>
        {
            services.AddSingleton(clock);
            var real = services.Single(service => service.ServiceType == typeof(IJobRepository));
            services.Remove(real);
            services.AddScoped<IJobRepository>(provider => new RacingJobRepository(
                (IJobRepository)ActivatorUtilities.CreateInstance(provider, real.ImplementationType!),
                races));
        });

    /// <summary>
    /// Another device's request, run once: just before the next save of a Job action, or just before the next read of a Job.
    /// Each is taken when it runs, so the other device's own request does not run it again.
    /// </summary>
    private sealed class JobRaces
    {
        private Func<Task>? _beforeSave;
        private Func<Task>? _beforeReadBack;

        public Func<Task>? BeforeSave { set => _beforeSave = value; }

        public Func<Task>? BeforeReadBack { set => _beforeReadBack = value; }

        public Task RunBeforeSaveAsync() => Interlocked.Exchange(ref _beforeSave, null)?.Invoke() ?? Task.CompletedTask;

        public Task RunBeforeReadBackAsync() => Interlocked.Exchange(ref _beforeReadBack, null)?.Invoke() ?? Task.CompletedTask;
    }

    private sealed class RacingJobRepository(IJobRepository inner, JobRaces races) : IJobRepository
    {
        public void Add(Job job) => inner.Add(job);

        public void Remove(Job job) => inner.Remove(job);

        public async Task<JobDetails?> GetAsync(Guid jobId, CancellationToken cancellationToken)
        {
            await races.RunBeforeReadBackAsync();
            return await inner.GetAsync(jobId, cancellationToken);
        }

        public Task<Job?> FindAsync(Guid jobId, CancellationToken cancellationToken) => inner.FindAsync(jobId, cancellationToken);

        public Task<Job?> FindWithExpensesAsync(Guid jobId, CancellationToken cancellationToken) => inner.FindWithExpensesAsync(jobId, cancellationToken);

        public Task<Job?> FindToCompleteAsync(Guid jobId, CancellationToken cancellationToken) => inner.FindToCompleteAsync(jobId, cancellationToken);

        public void GuardVersion(Job job) => inner.GuardVersion(job);

        public Task<bool> CustomerExistsAsync(Guid customerId, CancellationToken cancellationToken) =>
            inner.CustomerExistsAsync(customerId, cancellationToken);

        public async Task<bool> SaveChangesAsync(CancellationToken cancellationToken)
        {
            await races.RunBeforeSaveAsync();
            return await inner.SaveChangesAsync(cancellationToken);
        }
    }
}