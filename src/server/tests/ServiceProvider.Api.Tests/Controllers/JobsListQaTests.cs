using System.Data;
using System.Diagnostics;
using System.Globalization;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;

using Microsoft.Data.SqlClient;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

using ServiceProvider.Api.Tests.TestSupport;
using ServiceProvider.Tests.Shared;

using Xunit.Abstractions;

namespace ServiceProvider.Api.Tests.Controllers;

/// <summary>
/// QA black-box tests for 3.7-T1 (issue #309): GET /api/jobs, the Jobs list (Story 3.7).
/// Written from the task card, Story 3.7, the handoff and openapi.json only.
/// Access tokens are checked against the real clock, so the API clock is held at the real UTC now rounded down to
/// the minute, and each scenario is shaped around the Provider's local now: Jobs are made through the API, then Visit
/// dates and times, creation days and the Completed status are set in the test database.
/// The Provider's time zone is a US zone where it is between 4:00 and 19:59 now (Los Angeles when it is), so a
/// Visit a few hours before or after now stays on today.
/// </summary>
public sealed class JobsListQaTests(ITestOutputHelper output)
{
    private const string SignUpUrl = "/api/auth/sign-up";
    private const string JobsUrl = "/api/jobs";
    private const string Password = "Password1";
    private const string LosAngeles = "America/Los_Angeles";

    private static readonly string[] UsTimeZones =
    [
        LosAngeles, "America/New_York", "America/Chicago", "America/Denver", "America/Phoenix", "America/Anchorage",
        "America/Adak", "Pacific/Honolulu", "Pacific/Pago_Pago", "Pacific/Guam", "America/Puerto_Rico",
    ];

    private static readonly TimeOnly Eight = new(8, 0);
    private static readonly TimeOnly Nine = new(9, 0);

    // E1: a Provider with no Jobs gets { today, items: [] }, today in the Provider's time zone.
    [Fact]
    public async Task E1_No_jobs_gives_today_and_an_empty_list()
    {
        using var api = await StartAsync();
        var user = await SignUpAsync(api);

        var list = await GetListAsync(api, user);

        Assert.Equal(Iso(Day(user.LocalNow, 0)), list.GetProperty("today").GetString());
        Assert.Empty(list.GetProperty("items").EnumerateArray());
    }

    // E2: the answer is never cached.
    [Fact]
    public async Task E2_Answer_has_cache_control_no_store()
    {
        using var api = await StartAsync();
        var user = await SignUpAsync(api);

        using var response = await SendAsync(api.Client, HttpMethod.Get, JobsUrl, user.Token);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.True(response.Headers.CacheControl?.NoStore, $"Cache-Control was '{response.Headers.CacheControl}'.");
    }

    // E3: no token gives 401 auth.unauthorized.
    [Fact]
    public async Task E3_No_token_gives_401()
    {
        using var api = await StartAsync();

        using var response = await SendAsync(api.Client, HttpMethod.Get, JobsUrl, token: null);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        Assert.Equal("auth.unauthorized", (await ReadJsonAsync(response)).GetProperty("code").GetString());
    }

    // T1: today is the Provider's local date, also when UTC is already on another day.
    // With the real clock the case can only be shown in a zone whose date differs from UTC's right now.
    [Fact]
    public async Task T1_Today_follows_the_providers_time_zone_not_utc()
    {
        using var api = await StartAsync();
        var utcDate = DateOnly.FromDateTime(api.UtcNow.UtcDateTime);
        var zone = UsTimeZones.FirstOrDefault(z => Day(LocalNow(api.UtcNow, z), 0) != utcDate);
        if (zone is null)
        {
            output.WriteLine($"T1 not reachable now: every US zone is on the UTC date {Iso(utcDate)} at {api.UtcNow:u}.");
            return;
        }

        var user = await SignUpAsync(api, zone);

        var list = await GetListAsync(api, user);

        output.WriteLine($"T1 at {api.UtcNow:u}: {zone} local {user.LocalNow:yyyy-MM-dd HH:mm}, UTC date {Iso(utcDate)}.");
        Assert.Equal(Iso(Day(user.LocalNow, 0)), list.GetProperty("today").GetString());
        Assert.NotEqual(Iso(utcDate), list.GetProperty("today").GetString());
    }

    // T2: after the Provider changes the time zone in the profile, today follows the new zone.
    [Fact]
    public async Task T2_Today_follows_a_changed_time_zone()
    {
        using var api = await StartAsync();
        var pair = (
            from first in UsTimeZones
            from second in UsTimeZones
            where Day(LocalNow(api.UtcNow, first), 0) != Day(LocalNow(api.UtcNow, second), 0)
            select (First: first, Second: second)).FirstOrDefault();
        if (pair.First is null)
        {
            output.WriteLine($"T2 not reachable now: every US zone is on the same date at {api.UtcNow:u}.");
            return;
        }

        var user = await SignUpAsync(api, pair.First);
        Assert.Equal(Iso(Day(user.LocalNow, 0)), (await GetListAsync(api, user)).GetProperty("today").GetString());

        using (var profile = await SendAsync(api.Client, HttpMethod.Get, $"/api/providers/{user.ProviderId}", user.Token))
        {
            Assert.Equal(HttpStatusCode.OK, profile.StatusCode);
            var version = (await ReadJsonAsync(profile)).GetProperty("version").GetInt32();
            using var change = await SendAsync(
                api.Client,
                HttpMethod.Put,
                $"/api/providers/{user.ProviderId}/tax-and-time-zone",
                user.Token,
                new { taxName = (string?)null, taxRate = 0, timeZoneId = pair.Second, version });
            Assert.Equal(HttpStatusCode.OK, change.StatusCode);
        }

        var list = await GetListAsync(api, user);

        Assert.Equal(Iso(Day(LocalNow(api.UtcNow, pair.Second), 0)), list.GetProperty("today").GetString());
    }

    // N1 (card: 10:00 AM): Visits yesterday, today ended an hour ago, tomorrow → nextVisit is tomorrow's; lastVisit null (L2).
    [Fact]
    public async Task N1_Next_visit_skips_visits_that_are_over()
    {
        var (user, item) = await ListWithVisitsAsync(now =>
        [
            new("Yesterday visit", Day(now, -1), Eight, Nine),
            new("Today visit", Day(now, 0), Time(now).AddHours(-2), Time(now).AddHours(-1)),
            new("Tomorrow visit", Day(now, 1), Eight, Nine),
        ]);

        AssertVisit(item.GetProperty("nextVisit"), Day(user.LocalNow, 1), Eight, Nine, "Tomorrow visit");
        AssertNull(item, "lastVisit");
    }

    // N2 (card: 8:30 AM): today's Visit is going on now → nextVisit is today's.
    [Fact]
    public async Task N2_Visit_going_on_now_is_the_next_visit()
    {
        var (user, item) = await ListWithVisitsAsync(now =>
        [
            new("Yesterday visit", Day(now, -1), Eight, Nine),
            new("Today visit", Day(now, 0), Time(now).AddMinutes(-30), Time(now).AddMinutes(30)),
            new("Tomorrow visit", Day(now, 1), Eight, Nine),
        ]);

        var now = Time(user.LocalNow);
        AssertVisit(item.GetProperty("nextVisit"), Day(user.LocalNow, 0), now.AddMinutes(-30), now.AddMinutes(30), "Today visit");
        AssertNull(item, "lastVisit");
    }

    // N3 (card: exactly 9:00): a Visit that ends exactly now is over (handoff) → nextVisit is tomorrow's.
    [Fact]
    public async Task N3_Visit_ending_exactly_now_is_over()
    {
        var (user, item) = await ListWithVisitsAsync(now =>
        [
            new("Yesterday visit", Day(now, -1), Eight, Nine),
            new("Today visit", Day(now, 0), Time(now).AddHours(-1), Time(now)),
            new("Tomorrow visit", Day(now, 1), Eight, Nine),
        ]);

        AssertVisit(item.GetProperty("nextVisit"), Day(user.LocalNow, 1), Eight, Nine, "Tomorrow visit");
        AssertNull(item, "lastVisit");
    }

    // N4: a Visit that ends one second from now is not over yet.
    [Fact]
    public async Task N4_Visit_ending_one_second_from_now_is_not_over()
    {
        var (user, item) = await ListWithVisitsAsync(now =>
        [
            new("Today visit", Day(now, 0), Time(now).AddHours(-1), Time(now).Add(TimeSpan.FromSeconds(1))),
            new("Tomorrow visit", Day(now, 1), Eight, Nine),
        ]);

        var now = Time(user.LocalNow);
        AssertVisit(item.GetProperty("nextVisit"), Day(user.LocalNow, 0), now.AddHours(-1), now.Add(TimeSpan.FromSeconds(1)), "Today visit");
    }

    // L1: every Visit over → nextVisit null, lastVisit is the latest one.
    [Fact]
    public async Task L1_All_visits_over_gives_the_latest_as_last_visit()
    {
        var (user, item) = await ListWithVisitsAsync(now =>
        [
            new("Earlier today visit", Day(now, 0), Time(now).AddHours(-2), Time(now).AddHours(-1)),
            new("Two days ago visit", Day(now, -2), Eight, Nine),
            new("Yesterday visit", Day(now, -1), Eight, Nine),
        ]);

        var now = Time(user.LocalNow);
        AssertNull(item, "nextVisit");
        AssertVisit(item.GetProperty("lastVisit"), Day(user.LocalNow, 0), now.AddHours(-2), now.AddHours(-1), "Earlier today visit");
    }

    // L2: while a Visit is still ahead, lastVisit is null (handoff: exactly one of the two is set).
    [Fact]
    public async Task L2_Last_visit_is_null_while_a_visit_is_ahead()
    {
        var (user, item) = await ListWithVisitsAsync(now =>
        [
            new("Yesterday visit", Day(now, -1), Eight, Nine),
            new("Tomorrow visit", Day(now, 1), Eight, Nine),
        ]);

        AssertVisit(item.GetProperty("nextVisit"), Day(user.LocalNow, 1), Eight, Nine, "Tomorrow visit");
        AssertNull(item, "lastVisit");
    }

    // L3: two overlapping Visits on one day, 6:00 AM–5:00 PM and 7:00–8:00 AM → lastVisit is the 7:00 one (later start).
    [Fact]
    public async Task L3_Overlapping_visits_last_visit_is_the_later_start()
    {
        var (user, item) = await ListWithVisitsAsync(now =>
        [
            new("Long visit", Day(now, -1), new TimeOnly(6, 0), new TimeOnly(17, 0)),
            new("Short visit", Day(now, -1), new TimeOnly(7, 0), Eight),
        ]);

        AssertNull(item, "nextVisit");
        AssertVisit(item.GetProperty("lastVisit"), Day(user.LocalNow, -1), new TimeOnly(7, 0), Eight, "Short visit");
    }

    // M1 (card: 10:00 PM–1:00 AM at 12:30 AM): a Visit from 10:00 PM yesterday that ends 30 minutes from now is not over.
    [Fact]
    public async Task M1_Overnight_visit_is_not_over_before_its_end_on_the_next_day()
    {
        var (user, item) = await ListWithVisitsAsync(now =>
            [new("Overnight visit", Day(now, -1), new TimeOnly(22, 0), Time(now).AddMinutes(30))]);

        AssertVisit(item.GetProperty("nextVisit"), Day(user.LocalNow, -1), new TimeOnly(22, 0), Time(user.LocalNow).AddMinutes(30), "Overnight visit");
        AssertNull(item, "lastVisit");
    }

    // M2 (card: at 1:30 AM): the same Visit, ended 30 minutes ago, is over.
    [Fact]
    public async Task M2_Overnight_visit_is_over_after_its_end_on_the_next_day()
    {
        var (user, item) = await ListWithVisitsAsync(now =>
            [new("Overnight visit", Day(now, -1), new TimeOnly(22, 0), Time(now).AddMinutes(-30))]);

        AssertNull(item, "nextVisit");
        AssertVisit(item.GetProperty("lastVisit"), Day(user.LocalNow, -1), new TimeOnly(22, 0), Time(user.LocalNow).AddMinutes(-30), "Overnight visit");
    }

    // M3 (at exactly 1:00 AM): the overnight Visit ending exactly now is over.
    [Fact]
    public async Task M3_Overnight_visit_ending_exactly_now_is_over()
    {
        var (user, item) = await ListWithVisitsAsync(now =>
            [new("Overnight visit", Day(now, -1), new TimeOnly(22, 0), Time(now))]);

        AssertNull(item, "nextVisit");
        AssertVisit(item.GetProperty("lastVisit"), Day(user.LocalNow, -1), new TimeOnly(22, 0), Time(user.LocalNow), "Overnight visit");
    }

    // S1–S3: an Active Job has neither date; Canceled has canceledOn (today, Provider's zone); Move to Active clears it.
    [Fact]
    public async Task S1_S3_Active_canceled_and_moved_back_to_active()
    {
        using var api = await StartAsync();
        var user = await SignUpAsync(api);
        var customerId = await CreateCustomerAsync(api, user, "Status Customer", []);
        var job = await CreateJobAsync(api, user, customerId, null, "Status job", "First visit");
        var id = job.GetProperty("id").GetGuid();

        var active = Item(await GetListAsync(api, user), id);
        Assert.Equal("Active", active.GetProperty("status").GetString());
        AssertNull(active, "paidOn");
        AssertNull(active, "canceledOn");

        var canceledJob = await PostJobActionAsync(api, user, id, "cancel", job.GetProperty("version").GetInt32());
        var canceled = Item(await GetListAsync(api, user), id);
        Assert.Equal("Canceled", canceled.GetProperty("status").GetString());
        Assert.Equal(Iso(Day(user.LocalNow, 0)), canceled.GetProperty("canceledOn").GetString());
        AssertNull(canceled, "paidOn");

        await PostJobActionAsync(api, user, id, "move-to-active", canceledJob.GetProperty("version").GetInt32());
        var back = Item(await GetListAsync(api, user), id);
        Assert.Equal("Active", back.GetProperty("status").GetString());
        AssertNull(back, "canceledOn");
        AssertNull(back, "paidOn");
    }

    // S4: a Completed Job (Status and PaidOn set in the test database: no endpoint completes a Job yet) has paidOn.
    [Fact]
    public async Task S4_Completed_job_has_paid_on()
    {
        using var api = await StartAsync();
        var user = await SignUpAsync(api);
        var customerId = await CreateCustomerAsync(api, user, "Paid Customer", []);
        var id = (await CreateJobAsync(api, user, customerId, null, "Paid job", "First visit")).GetProperty("id").GetGuid();
        var paidOn = Day(user.LocalNow, -1);
        await ExecuteAsync(api, "UPDATE Jobs SET Status = N'Completed', PaidOn = @paidOn WHERE Id = @id", ("@paidOn", paidOn.ToDateTime(TimeOnly.MinValue)), ("@id", id));

        var item = Item(await GetListAsync(api, user), id);

        Assert.Equal("Completed", item.GetProperty("status").GetString());
        Assert.Equal(Iso(paidOn), item.GetProperty("paidOn").GetString());
        AssertNull(item, "canceledOn");
    }

    // A1: the address is the Job's own address (cleaned up), not the Customer's.
    [Fact]
    public async Task A1_Address_is_the_jobs_address()
    {
        using var api = await StartAsync();
        var user = await SignUpAsync(api);
        var customerId = await CreateCustomerAsync(api, user, "Address Customer", [], "99 Customer Rd");
        var id = (await CreateJobAsync(api, user, customerId, "  12  Main St,   Apt #4 ", "Address job", "First visit")).GetProperty("id").GetGuid();

        var item = Item(await GetListAsync(api, user), id);

        Assert.Equal("12 Main St, Apt #4", item.GetProperty("address").GetString());
    }

    // A2: a Job made without an address (null, empty or blank) has address null.
    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public async Task A2_Job_without_address_has_null_address(string? address)
    {
        using var api = await StartAsync();
        var user = await SignUpAsync(api);
        var customerId = await CreateCustomerAsync(api, user, "No Address Customer", [], "99 Customer Rd");
        using var create = await PostJobAsync(api, user, customerId, address, "No address job", "First visit");
        if (address is not null && create.StatusCode != HttpStatusCode.Created)
        {
            output.WriteLine($"A2: POST /api/jobs with address '{address}' gave {(int)create.StatusCode}; no such Job can be made through the API.");
            return;
        }

        Assert.Equal(HttpStatusCode.Created, create.StatusCode);
        var id = (await ReadJsonAsync(create)).GetProperty("id").GetGuid();

        AssertNull(Item(await GetListAsync(api, user), id), "address");
    }

    // P1: customerName and every phone of the Customer as 10 digits, in the saved order.
    [Fact]
    public async Task P1_Customer_name_and_phones_as_10_digits_in_saved_order()
    {
        using var api = await StartAsync();
        var user = await SignUpAsync(api);
        var customerId = await CreateCustomerAsync(api, user, "José Núñez", ["(555) 234-5678", "+1 312 555 0199", "212.555.0123"]);
        var id = (await CreateJobAsync(api, user, customerId, null, "Phones job", "First visit")).GetProperty("id").GetGuid();

        var item = Item(await GetListAsync(api, user), id);

        Assert.Equal("José Núñez", item.GetProperty("customerName").GetString());
        Assert.Equal(["5552345678", "3125550199", "2125550123"], Strings(item.GetProperty("customerPhones")));
        Assert.Equal("Phones job", item.GetProperty("description").GetString());
    }

    // P2: a Customer with no phones gives an empty list, not null.
    [Fact]
    public async Task P2_Customer_without_phones_gives_an_empty_list()
    {
        using var api = await StartAsync();
        var user = await SignUpAsync(api);
        var customerId = await CreateCustomerAsync(api, user, "No Phone Customer", []);
        var id = (await CreateJobAsync(api, user, customerId, null, "No phones job", "First visit")).GetProperty("id").GetGuid();

        var phones = Item(await GetListAsync(api, user), id).GetProperty("customerPhones");

        Assert.Equal(JsonValueKind.Array, phones.ValueKind);
        Assert.Empty(phones.EnumerateArray());
    }

    // I1: Provider A's Jobs never appear for Provider B, even for a Customer with the same name and phone.
    [Fact]
    public async Task I1_Each_provider_sees_only_own_jobs()
    {
        using var api = await StartAsync();
        var a = await SignUpAsync(api);
        var b = await SignUpAsync(api);
        var aCustomer = await CreateCustomerAsync(api, a, "Shared Name", ["(555) 234-5678"]);
        var bCustomer = await CreateCustomerAsync(api, b, "Shared Name", ["(555) 234-5678"]);
        var aJobs = new[]
        {
            (await CreateJobAsync(api, a, aCustomer, "1 A St", "A first job", "Visit")).GetProperty("id").GetGuid(),
            (await CreateJobAsync(api, a, aCustomer, "2 A St", "A second job", "Visit")).GetProperty("id").GetGuid(),
        };
        var bJob = (await CreateJobAsync(api, b, bCustomer, "1 B St", "B job", "Visit")).GetProperty("id").GetGuid();

        Assert.Equal(aJobs.Order(), Ids(await GetListAsync(api, a)).Order());
        Assert.Equal([bJob], Ids(await GetListAsync(api, b)));
    }

    // I2: B's list is empty when only A has Jobs.
    [Fact]
    public async Task I2_Provider_without_jobs_sees_an_empty_list()
    {
        using var api = await StartAsync();
        var a = await SignUpAsync(api);
        var b = await SignUpAsync(api);
        var aCustomer = await CreateCustomerAsync(api, a, "A Customer", []);
        await CreateJobAsync(api, a, aCustomer, null, "A job", "Visit");

        Assert.Empty((await GetListAsync(api, b)).GetProperty("items").EnumerateArray());
        Assert.Single((await GetListAsync(api, a)).GetProperty("items").EnumerateArray());
    }

    // O1: rows come newest creation day first (openapi.json); creation days set in the database against the creation order.
    [Fact]
    public async Task O1_Rows_come_newest_creation_day_first()
    {
        using var api = await StartAsync();
        var user = await SignUpAsync(api);
        var customerId = await CreateCustomerAsync(api, user, "Order Customer", []);
        var ids = new List<Guid>();
        for (var i = 0; i < 3; i++)
        {
            ids.Add((await CreateJobAsync(api, user, customerId, null, $"Order job {i}", "Visit")).GetProperty("id").GetGuid());
        }

        for (var i = 0; i < 3; i++)
        {
            await ExecuteAsync(api, "UPDATE Jobs SET CreatedOn = @createdOn WHERE Id = @id", ("@createdOn", Day(user.LocalNow, -i).ToDateTime(TimeOnly.MinValue)), ("@id", ids[i]));
        }

        Assert.Equal(ids, Ids(await GetListAsync(api, user)));
    }

    // O2 (BUG-020): Jobs made one after another on the same day come newest first, as Choose job shows them. The clock
    // moves 5 ms before each Job, so every id carries its own creation time; the zone SignUpAsync picks keeps one day.
    [Fact]
    public async Task O2_Jobs_of_the_same_day_come_newest_first()
    {
        var clock = new MutableTimeProvider(CurrentMinute());
        using var api = await StartAsync(clock: clock);
        var user = await SignUpAsync(api);
        var customerId = await CreateCustomerAsync(api, user, "Same Day Customer", []);
        var ids = new List<Guid>();
        for (var i = 0; i < 3; i++)
        {
            clock.Advance(TimeSpan.FromMilliseconds(5));
            ids.Add((await CreateJobAsync(api, user, customerId, null, $"Same day job {i}", "Visit")).GetProperty("id").GetGuid());
        }

        Assert.Equal(ids.AsEnumerable().Reverse(), Ids(await GetListAsync(api, user)));
    }

    // G1: no Customer name, phone, address or email in the logs when Jobs are made, listed and canceled.
    [Fact]
    public async Task G1_No_customer_data_in_the_logs()
    {
        var logs = new RecordingLoggerProvider();
        using var api = await StartAsync(logs);
        var user = await SignUpAsync(api);
        var marker = Letters();
        var name = $"Qaname {marker}";
        var phone = $"55523{Random.Shared.Next(10000, 99999)}";
        var email = $"qa.secret.{marker}@example.com";
        var address = $"77 {marker} Lane #9";
        var customerId = await CreateCustomerAsync(api, user, name, [phone], address, email);
        var job = await CreateJobAsync(api, user, customerId, address, "Logged job", "Visit");
        await GetListAsync(api, user);
        await PostJobActionAsync(api, user, job.GetProperty("id").GetGuid(), "cancel", job.GetProperty("version").GetInt32());
        await GetListAsync(api, user);

        var text = logs.Text;
        Assert.NotEmpty(text);
        foreach (var value in new[] { marker, name, phone, email, address })
        {
            Assert.DoesNotContain(value, text, StringComparison.OrdinalIgnoreCase);
        }
    }

    // SP1: speed as an observation only: 200 Jobs of 3 Visits each, seeded in the database; 1 warm-up and 20 timed reads.
    [Fact]
    public async Task SP1_Speed_of_200_jobs_with_3_visits_each()
    {
        const int JobCount = 200;
        using var api = await StartAsync();
        var user = await SignUpAsync(api);
        var customers = new List<Guid>();
        for (var i = 0; i < 5; i++)
        {
            customers.Add(await CreateCustomerAsync(api, user, $"Speed Customer {i}", ["(555) 234-5678", "+1 312 555 0199"], $"{i} Speed St"));
        }

        var sample = await CreateJobAsync(api, user, customers[0], null, "Sample job", "A", "B", "C");
        var firstPosition = await ScalarAsync<int>(api, "SELECT MIN(Position) FROM Visits WHERE JobId = @id", ("@id", sample.GetProperty("id").GetGuid()));
        await SeedJobsAsync(api, user, customers, JobCount - 1, firstPosition);

        var timings = new List<double>();
        for (var i = 0; i <= 20; i++)
        {
            var stopwatch = Stopwatch.StartNew();
            var list = await GetListAsync(api, user);
            stopwatch.Stop();
            Assert.Equal(JobCount, list.GetProperty("items").GetArrayLength());
            if (i > 0)
            {
                timings.Add(stopwatch.Elapsed.TotalMilliseconds);
            }
        }

        timings.Sort();
        output.WriteLine(string.Create(
            CultureInfo.InvariantCulture,
            $"SP1: {JobCount} Jobs x 3 Visits, {timings.Count} reads: min {timings[0]:F0} ms, p50 {Percentile(timings, 0.50):F0} ms, p75 {Percentile(timings, 0.75):F0} ms, max {timings[^1]:F0} ms."));
    }

    private sealed record PlannedVisit(string Purpose, DateOnly Date, TimeOnly Start, TimeOnly End);

    private sealed record TestUser(string Token, Guid ProviderId, string TimeZone, DateTime LocalNow);

    private sealed class TestApi(ApiFactory factory, string connectionString, DateTimeOffset utcNow) : IDisposable
    {
        public HttpClient Client { get; } = factory.CreateClient();

        public string ConnectionString => connectionString;

        public DateTimeOffset UtcNow => utcNow;

        public void Dispose()
        {
            Client.Dispose();
            factory.Dispose();
        }
    }

    /// <summary>The API on a clock fixed to the current minute, or on <paramref name="clock"/> when a test must move it.</summary>
    private static async Task<TestApi> StartAsync(RecordingLoggerProvider? logs = null, MutableTimeProvider? clock = null)
    {
        var connectionString = await SqlServerTestDatabase.GetConnectionStringAsync();
        var utcNow = clock?.GetUtcNow() ?? CurrentMinute();
        var factory = new ApiFactory(
            connectionString: connectionString,
            configureServices: services =>
            {
                services.AddSingleton<TimeProvider>(clock ?? (TimeProvider)new FixedTimeProvider(utcNow));
                if (logs is not null)
                {
                    services.AddSingleton<ILoggerProvider>(logs);
                }
            });
        return new TestApi(factory, connectionString, utcNow);
    }

    private static DateTimeOffset CurrentMinute()
    {
        var now = DateTimeOffset.UtcNow;
        return new DateTimeOffset(now.Ticks - (now.Ticks % TimeSpan.TicksPerMinute), TimeSpan.Zero);
    }

    private static async Task<TestUser> SignUpAsync(TestApi api, string? zone = null)
    {
        zone ??= UsTimeZones.First(z => LocalNow(api.UtcNow, z).Hour is >= 4 and <= 19);
        var email = $"qa.jobs.{Guid.NewGuid():N}@example.com";
        using var response = await api.Client.PostAsJsonAsync(SignUpUrl, new { email, password = Password, timeZoneId = zone });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var token = (await ReadJsonAsync(response)).GetProperty("accessToken").GetString()!;
        using var me = await SendAsync(api.Client, HttpMethod.Get, "/api/me", token);
        Assert.Equal(HttpStatusCode.OK, me.StatusCode);
        return new TestUser(token, (await ReadJsonAsync(me)).GetProperty("providerId").GetGuid(), zone, LocalNow(api.UtcNow, zone));
    }

    private static async Task<(TestUser User, JsonElement Item)> ListWithVisitsAsync(Func<DateTime, PlannedVisit[]> plan)
    {
        using var api = await StartAsync();
        var user = await SignUpAsync(api);
        var visits = plan(user.LocalNow);
        var customerId = await CreateCustomerAsync(api, user, "Visit Customer", []);
        var job = await CreateJobAsync(api, user, customerId, null, "Visit scenario job", [.. visits.Select(visit => visit.Purpose)]);
        foreach (var visit in visits)
        {
            await ExecuteAsync(
                api,
                "UPDATE Visits SET [Date] = @date, StartTime = @start, EndTime = @end WHERE Id = @id",
                ("@date", visit.Date.ToDateTime(TimeOnly.MinValue)),
                ("@start", visit.Start.ToTimeSpan()),
                ("@end", visit.End.ToTimeSpan()),
                ("@id", VisitId(job, visit.Purpose)));
        }

        return (user, Item(await GetListAsync(api, user), job.GetProperty("id").GetGuid()));
    }

    private static async Task<Guid> CreateCustomerAsync(
        TestApi api, TestUser user, string name, string[] phones, string? address = null, string? email = null)
    {
        using var response = await SendAsync(api.Client, HttpMethod.Post, "/api/customers", user.Token, new
        {
            name,
            email = email ?? $"qa.customer.{Guid.NewGuid():N}@example.com",
            phones,
            addresses = address is null ? [] : new[] { new { text = address, label = "Home", otherLabel = (string?)null } },
            onSiteContactName = (string?)null,
            onSiteContactPhone = (string?)null,
            privateNotes = (string?)null,
            saveAnyway = true,
        });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return (await ReadJsonAsync(response)).GetProperty("id").GetGuid();
    }

    // The Visits are made in the future, a day apart from in 3 days, 8:00–9:00, in the order of the purposes.
    private static Task<HttpResponseMessage> PostJobAsync(
        TestApi api, TestUser user, Guid customerId, string? address, string description, params string[] purposes) =>
        SendAsync(api.Client, HttpMethod.Post, JobsUrl, user.Token, new
        {
            customerId,
            address,
            description,
            visits = purposes.Select((purpose, index) => new
            {
                date = Iso(Day(user.LocalNow, 3 + index)),
                startTime = "08:00:00",
                endTime = "09:00:00",
                purpose,
            }).ToArray(),
        });

    private static async Task<JsonElement> CreateJobAsync(
        TestApi api, TestUser user, Guid customerId, string? address, string description, params string[] purposes)
    {
        using var response = await PostJobAsync(api, user, customerId, address, description, purposes);
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return await ReadJsonAsync(response);
    }

    private static async Task<JsonElement> PostJobActionAsync(TestApi api, TestUser user, Guid id, string action, int version)
    {
        using var response = await SendAsync(api.Client, HttpMethod.Post, $"{JobsUrl}/{id}/{action}", user.Token, new { version });
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return await ReadJsonAsync(response);
    }

    private static async Task SeedJobsAsync(TestApi api, TestUser user, List<Guid> customers, int count, int firstPosition)
    {
        var today = Day(user.LocalNow, 0);
        var jobs = new DataTable();
        foreach (var (column, type) in new[]
        {
            ("Id", typeof(Guid)), ("ProviderId", typeof(Guid)), ("CustomerId", typeof(Guid)), ("Address", typeof(string)),
            ("Description", typeof(string)), ("Status", typeof(string)), ("CreatedOn", typeof(DateTime)), ("Version", typeof(int)),
            ("CanceledOn", typeof(DateTime)), ("PaidOn", typeof(DateTime)),
        })
        {
            jobs.Columns.Add(column, type);
        }

        var visits = new DataTable();
        foreach (var (column, type) in new[]
        {
            ("Id", typeof(Guid)), ("JobId", typeof(Guid)), ("Date", typeof(DateTime)), ("StartTime", typeof(TimeSpan)),
            ("EndTime", typeof(TimeSpan)), ("Purpose", typeof(string)), ("Position", typeof(int)), ("Version", typeof(int)),
        })
        {
            visits.Columns.Add(column, type);
        }

        for (var i = 0; i < count; i++)
        {
            var id = Guid.NewGuid();
            var status = (i % 10) switch { 0 => "Canceled", 1 => "Completed", _ => "Active" };
            var created = today.AddDays(-(i % 60)).ToDateTime(TimeOnly.MinValue);
            jobs.Rows.Add(
                id, user.ProviderId, customers[i % customers.Count], i % 4 == 0 ? DBNull.Value : $"{i} Seed Ave",
                $"Seeded job {i}", status, created, 0,
                status == "Canceled" ? created : DBNull.Value,
                status == "Completed" ? created : DBNull.Value);
            for (var v = 0; v < 3; v++)
            {
                var date = today.AddDays((i % 21) - 10 + (v * 2)).ToDateTime(TimeOnly.MinValue);
                visits.Rows.Add(Guid.NewGuid(), id, date, TimeSpan.FromHours(8 + v), TimeSpan.FromHours(9 + v), $"Seeded visit {v}", firstPosition + v, 0);
            }
        }

        await using var connection = new SqlConnection(api.ConnectionString);
        await connection.OpenAsync();
        foreach (var (table, data) in new[] { ("Jobs", jobs), ("Visits", visits) })
        {
            using var bulk = new SqlBulkCopy(connection, SqlBulkCopyOptions.CheckConstraints, null) { DestinationTableName = table };
            foreach (DataColumn column in data.Columns)
            {
                bulk.ColumnMappings.Add(column.ColumnName, column.ColumnName);
            }

            await bulk.WriteToServerAsync(data);
        }
    }

    private static async Task<int> ExecuteAsync(TestApi api, string sql, params (string Name, object Value)[] parameters)
    {
        await using var connection = new SqlConnection(api.ConnectionString);
        await connection.OpenAsync();
        await using var command = new SqlCommand(sql, connection);
        foreach (var (name, value) in parameters)
        {
            command.Parameters.AddWithValue(name, value);
        }

        var rows = await command.ExecuteNonQueryAsync();
        Assert.Equal(1, rows);
        return rows;
    }

    private static async Task<T> ScalarAsync<T>(TestApi api, string sql, params (string Name, object Value)[] parameters)
    {
        await using var connection = new SqlConnection(api.ConnectionString);
        await connection.OpenAsync();
        await using var command = new SqlCommand(sql, connection);
        foreach (var (name, value) in parameters)
        {
            command.Parameters.AddWithValue(name, value);
        }

        return (T)(await command.ExecuteScalarAsync())!;
    }

    private static async Task<JsonElement> GetListAsync(TestApi api, TestUser user)
    {
        using var response = await SendAsync(api.Client, HttpMethod.Get, JobsUrl, user.Token);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return await ReadJsonAsync(response);
    }

    private static JsonElement Item(JsonElement list, Guid id) =>
        Assert.Single(list.GetProperty("items").EnumerateArray(), item => item.GetProperty("id").GetGuid() == id);

    private static Guid[] Ids(JsonElement list) =>
        [.. list.GetProperty("items").EnumerateArray().Select(item => item.GetProperty("id").GetGuid())];

    private static Guid VisitId(JsonElement job, string purpose) =>
        Assert.Single(job.GetProperty("visits").EnumerateArray(), visit => visit.GetProperty("purpose").GetString() == purpose)
            .GetProperty("id").GetGuid();

    private static void AssertVisit(JsonElement visit, DateOnly date, TimeOnly start, TimeOnly end, string purpose)
    {
        Assert.Equal(JsonValueKind.Object, visit.ValueKind);
        Assert.Equal(
            (Iso(date), Clock(start), Clock(end), purpose),
            (visit.GetProperty("date").GetString(), visit.GetProperty("startTime").GetString(), visit.GetProperty("endTime").GetString(), visit.GetProperty("purpose").GetString()));
    }

    private static void AssertNull(JsonElement item, string property) =>
        Assert.Equal(JsonValueKind.Null, item.GetProperty(property).ValueKind);

    private static DateTime LocalNow(DateTimeOffset utcNow, string zone) =>
        TimeZoneInfo.ConvertTime(utcNow, TimeZoneInfo.FindSystemTimeZoneById(zone)).DateTime;

    private static DateOnly Day(DateTime localNow, int days) => DateOnly.FromDateTime(localNow).AddDays(days);

    private static TimeOnly Time(DateTime localNow) => TimeOnly.FromDateTime(localNow);

    private static string Iso(DateOnly date) => date.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);

    private static string Clock(TimeOnly time) => time.ToString("HH:mm:ss", CultureInfo.InvariantCulture);

    private static string[] Strings(JsonElement array) => [.. array.EnumerateArray().Select(value => value.GetString()!)];

    private static double Percentile(List<double> sorted, double share) =>
        sorted[Math.Max(0, (int)Math.Ceiling(share * sorted.Count) - 1)];

    private static string Letters() =>
        new([.. Guid.NewGuid().ToString("N").Select(c => (char)('a' + (c % 26)))]);

    private static async Task<HttpResponseMessage> SendAsync(
        HttpClient client, HttpMethod method, string url, string? token, object? body = null)
    {
        using var request = new HttpRequestMessage(method, url);
        if (token is not null)
        {
            request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        }

        if (body is not null)
        {
            request.Content = JsonContent.Create(body);
        }

        return await client.SendAsync(request);
    }

    private static async Task<JsonElement> ReadJsonAsync(HttpResponseMessage response)
    {
        using var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        return json.RootElement.Clone();
    }
}