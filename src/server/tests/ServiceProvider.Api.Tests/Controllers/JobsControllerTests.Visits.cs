using System.Globalization;
using System.Net;
using System.Text;
using System.Text.Json;

using ServiceProvider.Api.Errors;
using ServiceProvider.Api.Tests.TestSupport;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Api.Tests.Controllers;

/// <summary>
/// <c>POST /api/jobs/{jobId}/visits</c>, <c>PUT</c> and <c>DELETE /api/jobs/{jobId}/visits/{visitId}</c> (Story 3.3, Design
/// Note 3.3-T1a/T1b), with the isolation between Providers. The Jobs are made through <c>POST /api/jobs</c>, so these
/// tests also fail until 3.1-T1b is done. A Visit becomes a past Visit by moving the handler's clock forward: the access
/// token is checked against the system clock, so it stays valid. The database tests run on the test SQL Server container
/// (<see cref="SqlServerTestDatabase"/>).
/// </summary>
public sealed partial class JobsControllerTests
{
    [Fact]
    public async Task AddVisit_returns_201_with_the_Visit_at_version_0_and_the_read_shows_it_sorted_with_the_Job_version_raised()
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(clock);
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var job = await CreateJobWithVisitsAsync(client, provider, Visit(DayIn(clock, 2), "09:00:00", "10:00:00", "Replace the valve"));
        var jobId = job.GetProperty("id").GetGuid();

        // 08:00 without seconds is read as a time and written back as 08:00:00.
        using var added = await SendAsync(client, provider, HttpMethod.Post, VisitsUrl(jobId), Visit(DayIn(clock, 1), "08:00", "09:30", "  Inspect the leak "));

        Assert.Equal(HttpStatusCode.Created, added.StatusCode);
        Assert.True(added.Headers.CacheControl?.NoStore);
        Assert.Equal($"/api/jobs/{jobId}", added.Headers.Location?.AbsolutePath);
        var visit = await ReadJsonAsync(added);
        Assert.Equal(["date", "endTime", "id", "purpose", "startTime", "version"], PropertyNames(visit));
        Assert.Equal((DayIn(clock, 1), "08:00:00", "09:30:00", "Inspect the leak", 0), Summary(visit));
        Assert.NotEqual(Guid.Empty, visit.GetProperty("id").GetGuid());

        // Sorted by date and then by start time; the new Visit comes first, and the Job version is raised by 1.
        var read = await GetJobAsync(client, provider, jobId);
        Assert.Equal(
            [
                (DayIn(clock, 1), "08:00:00", "09:30:00", "Inspect the leak", 0),
                (DayIn(clock, 2), "09:00:00", "10:00:00", "Replace the valve", 0),
            ],
            VisitsOf(read).Select(Summary));
        Assert.Equal(visit.GetProperty("id").GetGuid(), VisitsOf(read)[0].GetProperty("id").GetGuid());
        Assert.Equal(1, read.GetProperty("version").GetInt32());
    }

    // Design Note 3.3-T1b, decision A1: an end earlier than the start is the next day, and the times come back as sent.
    [Fact]
    public async Task AddVisit_from_11_PM_to_1_AM_today_returns_201_with_the_times_as_sent()
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(clock);
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var job = await CreateJobWithVisitsAsync(client, provider, Visit(DayIn(clock, 1), "09:00:00", "10:00:00", "Replace the valve"));
        var jobId = job.GetProperty("id").GetGuid();

        using var added = await SendAsync(client, provider, HttpMethod.Post, VisitsUrl(jobId), Visit(DayIn(clock, 0), "23:00:00", "01:00:00", "Night repair"));

        Assert.Equal(HttpStatusCode.Created, added.StatusCode);
        Assert.Equal((DayIn(clock, 0), "23:00:00", "01:00:00", "Night repair", 0), Summary(await ReadJsonAsync(added)));
    }

    [Fact]
    public async Task AddVisit_saves_a_Visit_that_overlaps_another()
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(clock);
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var job = await CreateJobWithVisitsAsync(client, provider, Visit(DayIn(clock, 1), "09:00:00", "11:00:00", "Inspect the leak"));
        var jobId = job.GetProperty("id").GetGuid();

        using var added = await SendAsync(client, provider, HttpMethod.Post, VisitsUrl(jobId), Visit(DayIn(clock, 1), "10:00:00", "12:00:00", "Fit the new tap"));

        Assert.Equal(HttpStatusCode.Created, added.StatusCode);
        Assert.Equal(2, VisitsOf(await GetJobAsync(client, provider, jobId)).Length);
    }

    [Fact]
    public async Task AddVisit_with_an_empty_body_returns_every_required_error_on_the_plain_fields_and_saves_nothing()
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(clock);
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var job = await CreateJobWithVisitsAsync(client, provider, Visit(DayIn(clock, 1), "09:00:00", "10:00:00", "Inspect the leak"));
        var jobId = job.GetProperty("id").GetGuid();

        using var response = await SendAsync(client, provider, HttpMethod.Post, VisitsUrl(jobId), new { });

        Assert.Equal(
            [
                ("date", ErrorCodes.VisitDateRequired),
                ("startTime", ErrorCodes.VisitStartTimeRequired),
                ("endTime", ErrorCodes.VisitEndTimeRequired),
                ("purpose", ErrorCodes.VisitPurposeRequired),
            ],
            await AssertValidationFailedAsync(response));
        await AssertJobUnchangedAsync(client, provider, job);
    }

    [Fact]
    public async Task AddVisit_with_broken_rules_returns_each_code_on_its_field_and_saves_nothing()
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(clock);
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var job = await CreateJobWithVisitsAsync(client, provider, Visit(DayIn(clock, 1), "09:00:00", "10:00:00", "Inspect the leak"));
        var visitsUrl = VisitsUrl(job.GetProperty("id").GetGuid());

        using var pastDate = await SendAsync(client, provider, HttpMethod.Post, visitsUrl, Visit(DayIn(clock, -1), "14:00:00", "14:00:00", new string('p', 101)));
        Assert.Equal(
            [
                ("date", ErrorCodes.VisitDateInPast),
                ("endTime", ErrorCodes.VisitEndNotAfterStart),
                ("purpose", ErrorCodes.VisitPurposeTooLong),
            ],
            await AssertValidationFailedAsync(pastDate));

        using var lineBreak = await SendAsync(client, provider, HttpMethod.Post, visitsUrl, Visit(DayIn(clock, 1), "09:00:00", "10:00:00", "Inspect\nthe leak"));
        Assert.Equal([("purpose", ErrorCodes.VisitPurposeInvalid)], await AssertValidationFailedAsync(lineBreak));

        await AssertJobUnchangedAsync(client, provider, job);
    }

    [Fact]
    public async Task AddVisit_with_today_as_the_date_is_fine()
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(clock);
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var job = await CreateJobWithVisitsAsync(client, provider, Visit(DayIn(clock, 1), "09:00:00", "10:00:00", "Inspect the leak"));

        using var added = await SendAsync(client, provider, HttpMethod.Post, VisitsUrl(job.GetProperty("id").GetGuid()), Visit(DayIn(clock, 0), "09:00:00", "10:00:00", "Fit the new tap"));

        Assert.Equal(HttpStatusCode.Created, added.StatusCode);
    }

    [Fact]
    public async Task AddVisit_to_a_Job_with_5_Visits_returns_too_many_visits_on_visits_and_saves_nothing()
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(clock);
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var job = await CreateJobWithVisitsAsync(
            client, provider, [.. Enumerable.Range(1, 5).Select(day => Visit(DayIn(clock, day), "09:00:00", "10:00:00", "Inspect the leak"))]);

        using var response = await SendAsync(client, provider, HttpMethod.Post, VisitsUrl(job.GetProperty("id").GetGuid()), Visit(DayIn(clock, 6), "09:00:00", "10:00:00", "Fit the new tap"));

        Assert.Equal([("visits", ErrorCodes.JobTooManyVisits)], await AssertValidationFailedAsync(response));
        await AssertJobUnchangedAsync(client, provider, job);
    }

    [Fact]
    public async Task AddVisit_checks_the_fields_before_it_looks_for_the_Job()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);

        using var response = await SendAsync(client, provider, HttpMethod.Post, VisitsUrl(Guid.NewGuid()), new { });

        Assert.Equal(4, (await AssertValidationFailedAsync(response)).Length);
    }

    [Fact]
    public async Task UpdateVisit_returns_200_with_the_next_Visit_version_and_the_Job_version_unchanged()
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(clock);
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var job = await CreateJobWithVisitsAsync(
            client,
            provider,
            Visit(DayIn(clock, 1), "09:00:00", "10:00:00", "Inspect the leak"),
            Visit(DayIn(clock, 3), "09:00:00", "10:00:00", "Replace the valve"),
            Visit(DayIn(clock, 5), "09:00:00", "10:00:00", "Check the pump"));
        var jobId = job.GetProperty("id").GetGuid();
        var visitIds = VisitIdsOf(job);

        using var updated = await SendAsync(
            client, provider, HttpMethod.Put, VisitUrl(jobId, visitIds[2]), VisitWithVersion(DayIn(clock, 2), "13:00", "14:30", "  Fit the new tap ", 0));

        Assert.Equal(HttpStatusCode.OK, updated.StatusCode);
        Assert.True(updated.Headers.CacheControl?.NoStore);
        var visit = await ReadJsonAsync(updated);
        Assert.Equal(["date", "endTime", "id", "purpose", "startTime", "version"], PropertyNames(visit));
        Assert.Equal(visitIds[2], visit.GetProperty("id").GetGuid());
        Assert.Equal((DayIn(clock, 2), "13:00:00", "14:30:00", "Fit the new tap", 1), Summary(visit));

        // The changed Visit moved from last to the middle of the sort order; the others keep their version.
        var read = await GetJobAsync(client, provider, jobId);
        Assert.Equal(
            [
                (DayIn(clock, 1), "09:00:00", "10:00:00", "Inspect the leak", 0),
                (DayIn(clock, 2), "13:00:00", "14:30:00", "Fit the new tap", 1),
                (DayIn(clock, 3), "09:00:00", "10:00:00", "Replace the valve", 0),
            ],
            VisitsOf(read).Select(Summary));
        Assert.Equal(0, read.GetProperty("version").GetInt32());
    }

    [Fact]
    public async Task UpdateVisit_with_the_returned_version_works_again_and_an_older_version_returns_409_and_changes_nothing()
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(clock);
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var job = await CreateJobWithVisitsAsync(client, provider, Visit(DayIn(clock, 1), "09:00:00", "10:00:00", "Inspect the leak"));
        var jobId = job.GetProperty("id").GetGuid();
        var url = VisitUrl(jobId, VisitIdsOf(job)[0]);

        using (var first = await SendAsync(client, provider, HttpMethod.Put, url, VisitWithVersion(DayIn(clock, 1), "09:00:00", "10:00:00", "Fit the new tap", 0)))
        {
            Assert.Equal(HttpStatusCode.OK, first.StatusCode);
        }

        using var stale = await SendAsync(client, provider, HttpMethod.Put, url, VisitWithVersion(DayIn(clock, 1), "09:00:00", "10:00:00", "Replace the valve", 0));

        Assert.Equal(HttpStatusCode.Conflict, stale.StatusCode);
        Assert.Equal(ApiProblems.ContentType, stale.Content.Headers.ContentType?.MediaType);
        Assert.Equal(ErrorCodes.ChangedElsewhere, (await ReadJsonAsync(stale)).GetProperty("code").GetString());
        Assert.Equal(
            [(DayIn(clock, 1), "09:00:00", "10:00:00", "Fit the new tap", 1)],
            VisitsOf(await GetJobAsync(client, provider, jobId)).Select(Summary));

        using var current = await SendAsync(client, provider, HttpMethod.Put, url, VisitWithVersion(DayIn(clock, 1), "09:00:00", "10:00:00", "Replace the valve", 1));
        Assert.Equal(HttpStatusCode.OK, current.StatusCode);
        Assert.Equal(2, (await ReadJsonAsync(current)).GetProperty("version").GetInt32());
    }

    // Passes with the stub already: model binding refuses the body before the action runs.
    [Fact]
    public async Task UpdateVisit_with_the_version_as_a_string_is_refused()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);

        using var response = await SendAsync(
            client,
            provider,
            HttpMethod.Put,
            VisitUrl(Guid.NewGuid(), Guid.NewGuid()),
            new { date = "2030-01-01", startTime = "08:00:00", endTime = "09:00:00", purpose = "Inspect the leak", version = "0" });

        await AssertUnreadableBodyAsync(response);
    }

    [Fact]
    public async Task UpdateVisit_without_the_version_is_refused_and_changes_nothing()
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(clock);
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var job = await CreateJobWithVisitsAsync(client, provider, Visit(DayIn(clock, 1), "09:00:00", "10:00:00", "Inspect the leak"));

        using var response = await SendAsync(
            client,
            provider,
            HttpMethod.Put,
            VisitUrl(job.GetProperty("id").GetGuid(), VisitIdsOf(job)[0]),
            Visit(DayIn(clock, 1), "09:00:00", "10:00:00", "Fit the new tap"));

        await AssertUnreadableBodyAsync(response);
        await AssertJobUnchangedAsync(client, provider, job);
    }

    [Fact]
    public async Task UpdateVisit_with_broken_rules_returns_every_error_and_saves_nothing()
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(clock);
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var job = await CreateJobWithVisitsAsync(client, provider, Visit(DayIn(clock, 1), "09:00:00", "10:00:00", "Inspect the leak"));
        var url = VisitUrl(job.GetProperty("id").GetGuid(), VisitIdsOf(job)[0]);

        using var response = await SendAsync(client, provider, HttpMethod.Put, url, VisitWithVersion(DayIn(clock, -1), "10:00:00", "10:00:00", " ", 0));

        Assert.Equal(
            [
                ("date", ErrorCodes.VisitDateInPast),
                ("endTime", ErrorCodes.VisitEndNotAfterStart),
                ("purpose", ErrorCodes.VisitPurposeRequired),
            ],
            await AssertValidationFailedAsync(response));
        await AssertJobUnchangedAsync(client, provider, job);
    }

    [Fact]
    public async Task UpdateVisit_of_a_Visit_dated_today_is_fine_and_of_a_Visit_dated_before_today_returns_past_locked_on_visitId()
    {
        var clock = new MutableTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(clock);
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var job = await CreateJobWithVisitsAsync(
            client,
            provider,
            Visit(DayIn(clock, 1), "09:00:00", "10:00:00", "Inspect the leak"),
            Visit(DayIn(clock, 5), "09:00:00", "10:00:00", "Replace the valve"));
        var jobId = job.GetProperty("id").GetGuid();
        var visitIds = VisitIdsOf(job);
        var future = DayIn(clock, 5);

        // The next day, the Visit made for it is dated today and can still be changed, whatever the time of day.
        clock.Advance(TimeSpan.FromDays(1));
        using (var today = await SendAsync(client, provider, HttpMethod.Put, VisitUrl(jobId, visitIds[0]), VisitWithVersion(DayIn(clock, 0), "09:00:00", "10:00:00", "Fit the new tap", 0)))
        {
            Assert.Equal(HttpStatusCode.OK, today.StatusCode);
        }

        // Two days later it is a past Visit: view only.
        clock.Advance(TimeSpan.FromDays(2));
        using var past = await SendAsync(client, provider, HttpMethod.Put, VisitUrl(jobId, visitIds[0]), VisitWithVersion(future, "09:00:00", "10:00:00", "Replace the valve", 1));

        Assert.Equal([("visitId", ErrorCodes.VisitPastLocked)], await AssertValidationFailedAsync(past));
        Assert.Equal("Fit the new tap", VisitsOf(await GetJobAsync(client, provider, jobId))[0].GetProperty("purpose").GetString());
    }

    [Fact]
    public async Task UpdateVisit_returns_the_same_404_for_a_missing_Job_another_Jobs_Visit_and_a_deleted_Visit()
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(clock);
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var job = await CreateJobWithVisitsAsync(
            client,
            provider,
            Visit(DayIn(clock, 1), "09:00:00", "10:00:00", "Inspect the leak"),
            Visit(DayIn(clock, 2), "09:00:00", "10:00:00", "Replace the valve"));
        var otherJob = await CreateJobWithVisitsAsync(client, provider, Visit(DayIn(clock, 1), "09:00:00", "10:00:00", "Inspect the pump"));
        var jobId = job.GetProperty("id").GetGuid();
        var body = VisitWithVersion(DayIn(clock, 3), "09:00:00", "10:00:00", "Fit the new tap", 0);

        using var missingJob = await SendAsync(client, provider, HttpMethod.Put, VisitUrl(Guid.NewGuid(), VisitIdsOf(job)[0]), body);
        var missingBody = await AssertNotFoundProblemAsync(missingJob);

        using var otherJobsVisit = await SendAsync(client, provider, HttpMethod.Put, VisitUrl(jobId, VisitIdsOf(otherJob)[0]), body);
        Assert.Equal(missingBody, await AssertNotFoundProblemAsync(otherJobsVisit));

        using var unknownVisit = await SendAsync(client, provider, HttpMethod.Put, VisitUrl(jobId, Guid.NewGuid()), body);
        Assert.Equal(missingBody, await AssertNotFoundProblemAsync(unknownVisit));

        using (var deleted = await SendAsync(client, provider, HttpMethod.Delete, VisitUrl(jobId, VisitIdsOf(job)[1])))
        {
            Assert.Equal(HttpStatusCode.NoContent, deleted.StatusCode);
        }

        using var deletedVisit = await SendAsync(client, provider, HttpMethod.Put, VisitUrl(jobId, VisitIdsOf(job)[1]), body);
        Assert.Equal(missingBody, await AssertNotFoundProblemAsync(deletedVisit));
    }

    [Fact]
    public async Task DeleteVisit_returns_204_the_read_no_longer_shows_it_and_the_Job_version_is_raised()
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(clock);
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var job = await CreateJobWithVisitsAsync(
            client,
            provider,
            Visit(DayIn(clock, 1), "09:00:00", "10:00:00", "Inspect the leak"),
            Visit(DayIn(clock, 2), "09:00:00", "10:00:00", "Replace the valve"));
        var jobId = job.GetProperty("id").GetGuid();
        var visitIds = VisitIdsOf(job);

        using var deleted = await SendAsync(client, provider, HttpMethod.Delete, VisitUrl(jobId, visitIds[0]));

        Assert.Equal(HttpStatusCode.NoContent, deleted.StatusCode);
        Assert.True(deleted.Headers.CacheControl?.NoStore);
        Assert.Equal(string.Empty, await deleted.Content.ReadAsStringAsync());
        var read = await GetJobAsync(client, provider, jobId);
        Assert.Equal(visitIds[1], Assert.Single(VisitsOf(read)).GetProperty("id").GetGuid());
        Assert.Equal(1, read.GetProperty("version").GetInt32());
    }

    [Fact]
    public async Task DeleteVisit_of_the_only_Visit_returns_visits_required_on_visits_and_saves_nothing()
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(clock);
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var job = await CreateJobWithVisitsAsync(client, provider, Visit(DayIn(clock, 1), "09:00:00", "10:00:00", "Inspect the leak"));

        using var response = await SendAsync(client, provider, HttpMethod.Delete, VisitUrl(job.GetProperty("id").GetGuid(), VisitIdsOf(job)[0]));

        Assert.Equal([("visits", ErrorCodes.JobVisitsRequired)], await AssertValidationFailedAsync(response));
        await AssertJobUnchangedAsync(client, provider, job);
    }

    [Fact]
    public async Task DeleteVisit_of_a_Visit_dated_before_today_returns_past_locked_on_visitId_and_saves_nothing()
    {
        var clock = new MutableTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(clock);
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var job = await CreateJobWithVisitsAsync(
            client,
            provider,
            Visit(DayIn(clock, 1), "09:00:00", "10:00:00", "Inspect the leak"),
            Visit(DayIn(clock, 5), "09:00:00", "10:00:00", "Replace the valve"));

        // Three days later the first Visit is a past Visit.
        clock.Advance(TimeSpan.FromDays(3));
        using var response = await SendAsync(client, provider, HttpMethod.Delete, VisitUrl(job.GetProperty("id").GetGuid(), VisitIdsOf(job)[0]));

        Assert.Equal([("visitId", ErrorCodes.VisitPastLocked)], await AssertValidationFailedAsync(response));
        await AssertJobUnchangedAsync(client, provider, job);
    }

    [Fact]
    public async Task DeleteVisit_returns_the_same_404_for_a_missing_Job_another_Jobs_Visit_and_a_deleted_Visit()
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(clock);
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var job = await CreateJobWithVisitsAsync(
            client,
            provider,
            Visit(DayIn(clock, 1), "09:00:00", "10:00:00", "Inspect the leak"),
            Visit(DayIn(clock, 2), "09:00:00", "10:00:00", "Replace the valve"),
            Visit(DayIn(clock, 3), "09:00:00", "10:00:00", "Fit the new tap"));
        var otherJob = await CreateJobWithVisitsAsync(client, provider, Visit(DayIn(clock, 1), "09:00:00", "10:00:00", "Inspect the pump"));
        var jobId = job.GetProperty("id").GetGuid();
        var visitIds = VisitIdsOf(job);

        using var missingJob = await SendAsync(client, provider, HttpMethod.Delete, VisitUrl(Guid.NewGuid(), visitIds[0]));
        var missingBody = await AssertNotFoundProblemAsync(missingJob);

        using var otherJobsVisit = await SendAsync(client, provider, HttpMethod.Delete, VisitUrl(jobId, VisitIdsOf(otherJob)[0]));
        Assert.Equal(missingBody, await AssertNotFoundProblemAsync(otherJobsVisit));

        using (var deleted = await SendAsync(client, provider, HttpMethod.Delete, VisitUrl(jobId, visitIds[0])))
        {
            Assert.Equal(HttpStatusCode.NoContent, deleted.StatusCode);
        }

        using var deletedAgain = await SendAsync(client, provider, HttpMethod.Delete, VisitUrl(jobId, visitIds[0]));
        Assert.Equal(missingBody, await AssertNotFoundProblemAsync(deletedAgain));
        Assert.Equal(2, VisitsOf(await GetJobAsync(client, provider, jobId)).Length);
        Assert.Single(VisitsOf(await GetJobAsync(client, provider, otherJob.GetProperty("id").GetGuid())));
    }

    [Fact]
    public async Task Another_Providers_Job_returns_the_same_404_as_a_missing_one_on_add_update_and_delete_and_nothing_changes()
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(clock);
        using var client = factory.CreateClient();
        var providerA = await SignUpAsync(client);
        var providerB = await SignUpAsync(client);
        var jobOfA = await CreateJobWithVisitsAsync(
            client,
            providerA,
            Visit(DayIn(clock, 1), "09:00:00", "10:00:00", "Inspect the leak"),
            Visit(DayIn(clock, 2), "09:00:00", "10:00:00", "Replace the valve"));
        var jobId = jobOfA.GetProperty("id").GetGuid();
        var visitId = VisitIdsOf(jobOfA)[0];
        var visit = Visit(DayIn(clock, 3), "09:00:00", "10:00:00", "Fit the new tap");
        var edit = VisitWithVersion(DayIn(clock, 3), "09:00:00", "10:00:00", "Fit the new tap", 0);

        using var missingAdd = await SendAsync(client, providerB, HttpMethod.Post, VisitsUrl(Guid.NewGuid()), visit);
        var missingBody = await AssertNotFoundProblemAsync(missingAdd);

        using var foreignAdd = await SendAsync(client, providerB, HttpMethod.Post, VisitsUrl(jobId), visit);
        Assert.Equal(missingBody, await AssertNotFoundProblemAsync(foreignAdd));

        using var foreignUpdate = await SendAsync(client, providerB, HttpMethod.Put, VisitUrl(jobId, visitId), edit);
        Assert.Equal(missingBody, await AssertNotFoundProblemAsync(foreignUpdate));

        using var foreignDelete = await SendAsync(client, providerB, HttpMethod.Delete, VisitUrl(jobId, visitId));
        Assert.Equal(missingBody, await AssertNotFoundProblemAsync(foreignDelete));

        await AssertJobUnchangedAsync(client, providerA, jobOfA);
    }

    // Passes with the stub already: model binding refuses the body before the action runs.
    [Fact]
    public async Task A_date_that_is_not_a_date_makes_the_Visit_body_unreadable_and_returns_validation_failed_without_field_errors()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);

        using var add = await SendAsync(client, provider, HttpMethod.Post, VisitsUrl(Guid.NewGuid()), Visit("tomorrow", "08:00:00", "09:00:00", "Inspect the leak"));
        await AssertUnreadableBodyAsync(add);

        using var update = await SendAsync(
            client, provider, HttpMethod.Put, VisitUrl(Guid.NewGuid(), Guid.NewGuid()), VisitWithVersion("tomorrow", "08:00:00", "09:00:00", "Inspect the leak", 0));
        await AssertUnreadableBodyAsync(update);
    }

    // Passes with the stub already: the fallback authorization policy answers before any action runs.
    [Theory]
    [InlineData("POST", "/api/jobs/00000000-0000-0000-0000-000000000001/visits")]
    [InlineData("PUT", "/api/jobs/00000000-0000-0000-0000-000000000001/visits/00000000-0000-0000-0000-000000000002")]
    [InlineData("DELETE", "/api/jobs/00000000-0000-0000-0000-000000000001/visits/00000000-0000-0000-0000-000000000002")]
    public async Task No_token_returns_401_on_the_Visit_actions(string method, string path)
    {
        using var factory = ApiFactory.Shared();
        using var client = factory.CreateClient();
        using var request = new HttpRequestMessage(new HttpMethod(method), path)
        {
            Content = method == "DELETE" ? null : new StringContent("{}", Encoding.UTF8, "application/json"),
        };

        using var response = await client.SendAsync(request);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        using var problem = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.Equal(ErrorCodes.Unauthorized, problem.RootElement.GetProperty("code").GetString());
    }

    private static string VisitsUrl(Guid jobId) => $"{JobsUrl}/{jobId}/visits";

    private static string VisitUrl(Guid jobId, Guid visitId) => $"{JobsUrl}/{jobId}/visits/{visitId}";

    private static object VisitWithVersion(string date, string startTime, string endTime, string purpose, int version) =>
        new { date, startTime, endTime, purpose, version };

    /// <summary>The day <paramref name="clock"/> shows in <see cref="TimeZoneId"/>, moved by <paramref name="days"/>, as the API writes a date.</summary>
    private static string DayIn(TimeProvider clock, int days) =>
        DateOnly.ParseExact(TodayIn(TimeZoneId, clock), "yyyy-MM-dd", CultureInfo.InvariantCulture)
            .AddDays(days)
            .ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);

    private static (string Date, string StartTime, string EndTime, string Purpose, int Version) Summary(JsonElement visit) => (
        visit.GetProperty("date").GetString()!,
        visit.GetProperty("startTime").GetString()!,
        visit.GetProperty("endTime").GetString()!,
        visit.GetProperty("purpose").GetString()!,
        visit.GetProperty("version").GetInt32());

    private static JsonElement[] VisitsOf(JsonElement job) => [.. job.GetProperty("visits").EnumerateArray()];

    private static Guid[] VisitIdsOf(JsonElement job) => [.. VisitsOf(job).Select(visit => visit.GetProperty("id").GetGuid())];

    /// <summary>Makes a Customer and a Job of the Provider with these Visits, and returns the created Job as the API answered.</summary>
    internal static async Task<JsonElement> CreateJobWithVisitsAsync(HttpClient client, SignedUpProvider provider, params object[] visits)
    {
        var customerId = await CreateCustomerAsync(client, provider);
        using var created = await SendAsync(client, provider, HttpMethod.Post, JobsUrl, new { customerId, description = "Fix kitchen sink", visits });
        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        return await ReadJsonAsync(created);
    }

    private static async Task<JsonElement> GetJobAsync(HttpClient client, SignedUpProvider provider, Guid jobId)
    {
        using var read = await SendAsync(client, provider, HttpMethod.Get, $"{JobsUrl}/{jobId}");
        return await AssertOkNoStoreAsync(read);
    }

    /// <summary>Checks that the Job reads exactly as it did when it was created: no Visit and no version changed.</summary>
    private static async Task AssertJobUnchangedAsync(HttpClient client, SignedUpProvider provider, JsonElement created)
    {
        var read = await GetJobAsync(client, provider, created.GetProperty("id").GetGuid());
        Assert.Equal(created.ToString(), read.ToString());
    }

    private static async Task AssertUnreadableBodyAsync(HttpResponseMessage response)
    {
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var problem = await ReadJsonAsync(response);
        Assert.Equal(ErrorCodes.ValidationFailed, problem.GetProperty("code").GetString());
        Assert.True(!problem.TryGetProperty("errors", out var errors) || errors.ValueKind == JsonValueKind.Null);
    }
}