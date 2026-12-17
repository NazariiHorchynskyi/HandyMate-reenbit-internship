using System.Globalization;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;

using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.IdentityModel.JsonWebTokens;

using ServiceProvider.Api.Errors;
using ServiceProvider.Api.Tests.TestSupport;
using ServiceProvider.Infrastructure.Auth;
using ServiceProvider.Infrastructure.Persistence;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Api.Tests.Controllers;

/// <summary>
/// <c>POST /api/jobs</c> and <c>GET /api/jobs/{id}</c> (Story 3.1, Design Note 3.1-T1a/T1b), with the isolation between
/// Providers. The database tests run on the test SQL Server container (<see cref="SqlServerTestDatabase"/>).
/// </summary>
public sealed partial class JobsControllerTests
{
    private const string SignUpUrl = "/api/auth/sign-up";
    private const string CustomersUrl = "/api/customers";
    private const string JobsUrl = "/api/jobs";
    private const string Password = "Password1";
    private const string TimeZoneId = "America/Chicago";

    private static readonly string[] TwoPhones = ["555 345 6789", "(555) 234-5678"];

    [Fact]
    public async Task Create_returns_201_with_the_Job_and_its_Location_and_the_read_returns_the_same_Job()
    {
        // The real time, held still: the access token is checked against the system clock, and the expected day must
        // not change during the test. The Domain tests check a time when the day in Chicago differs from the UTC day.
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(clock);
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var customerId = await CreateCustomerAsync(client, provider, new
        {
            name = "Mary-Jane O'Brien",
            email = "mj@example.com",
            phones = TwoPhones,
            addresses = new object[] { new { text = "12 Main St, Apt #4", label = "Home" } },
        });

        using var created = await SendAsync(client, provider, HttpMethod.Post, JobsUrl, new
        {
            customerId,
            address = " 12  Main St, Apt #4 ",
            description = "  Fix kitchen sink ",
            visits = new object[]
            {
                Visit(Day(2, clock), "09:00:00", "10:00:00", "Replace the valve"),
                Visit(Day(1, clock), "23:00:00", "01:00:00", "Emergency call"),
                Visit(Day(1, clock), "13:00:00", "14:30:00", " Fit the new tap "),
                Visit(Day(1, clock), "08:00:00", "09:00:00", "Inspect the leak"),
            },
        });

        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        Assert.True(created.Headers.CacheControl?.NoStore);
        var job = await ReadJsonAsync(created);
        var id = job.GetProperty("id").GetGuid();
        Assert.Equal($"/api/jobs/{id}", created.Headers.Location?.AbsolutePath);
        Assert.Equal(
            ["address", "canBeDeleted", "canceledOn", "createdOn", "customer", "description", "estimate", "expenses", "expensesTotal", "hasDraftDocuments", "hasExpenses", "id", "invoice", "paidOn", "status", "version", "visits"],
            PropertyNames(job));
        Assert.Equal("Active", job.GetProperty("status").GetString());
        Assert.Equal(TodayIn(TimeZoneId, clock), job.GetProperty("createdOn").GetString());
        Assert.Equal(0, job.GetProperty("version").GetInt32());
        Assert.Equal("12 Main St, Apt #4", job.GetProperty("address").GetString());
        Assert.Equal("Fix kitchen sink", job.GetProperty("description").GetString());

        // Contact details only: the first phone, never the private notes.
        var customer = job.GetProperty("customer");
        Assert.Equal(["email", "id", "name", "phone"], PropertyNames(customer));
        Assert.Equal(customerId, customer.GetProperty("id").GetGuid());
        Assert.Equal("Mary-Jane O'Brien", customer.GetProperty("name").GetString());
        Assert.Equal("mj@example.com", customer.GetProperty("email").GetString());
        Assert.Equal("5553456789", customer.GetProperty("phone").GetString());

        // Sorted by date and then by start time, whatever the order sent. The 11 PM Visit ends at 1 AM the next day
        // (decision F) and comes back as sent, on its start day.
        var visits = job.GetProperty("visits").EnumerateArray().ToArray();
        Assert.All(visits, visit => Assert.Equal(["date", "endTime", "id", "purpose", "startTime", "version"], PropertyNames(visit)));
        Assert.Equal(
            [
                (Day(1, clock), "08:00:00", "09:00:00", "Inspect the leak"),
                (Day(1, clock), "13:00:00", "14:30:00", "Fit the new tap"),
                (Day(1, clock), "23:00:00", "01:00:00", "Emergency call"),
                (Day(2, clock), "09:00:00", "10:00:00", "Replace the valve"),
            ],
            visits.Select(visit => (
                visit.GetProperty("date").GetString()!,
                visit.GetProperty("startTime").GetString()!,
                visit.GetProperty("endTime").GetString()!,
                visit.GetProperty("purpose").GetString()!)));
        Assert.Equal(4, visits.Select(visit => visit.GetProperty("id").GetGuid()).Distinct().Count());

        using var read = await SendAsync(client, provider, HttpMethod.Get, created.Headers.Location!.AbsolutePath);
        var readJob = await AssertOkNoStoreAsync(read);
        Assert.Equal(job.ToString(), readJob.ToString());
    }

    [Fact]
    public async Task Create_with_an_empty_body_returns_every_required_error_at_once_and_saves_nothing()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);

        using var response = await SendAsync(client, provider, HttpMethod.Post, JobsUrl, new { });

        Assert.Equal(
            [
                ("customerId", ErrorCodes.JobCustomerRequired),
                ("description", ErrorCodes.JobDescriptionRequired),
                ("visits", ErrorCodes.JobVisitsRequired),
            ],
            await AssertValidationFailedAsync(response));
        Assert.Equal(0, await CountJobsAsync(factory, provider));
    }

    [Fact]
    public async Task Create_with_broken_rules_returns_each_code_on_its_field_and_saves_nothing()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var customerId = await CreateCustomerAsync(client, provider);

        using var tooLong = await SendAsync(client, provider, HttpMethod.Post, JobsUrl, new
        {
            customerId,
            address = new string('a', 251),
            description = new string('d', 101),
            visits = new object[]
            {
                new { },
                Visit(Day(1), "14:00:00", "14:00:00", new string('p', 101)),
                Visit(Day(1), "08:00:00", "09:00:00", "Inspect\nthe leak"),
            },
        });
        Assert.Equal(
            [
                ("address", ErrorCodes.JobAddressTooLong),
                ("description", ErrorCodes.JobDescriptionTooLong),
                ("visits[0].date", ErrorCodes.VisitDateRequired),
                ("visits[0].startTime", ErrorCodes.VisitStartTimeRequired),
                ("visits[0].endTime", ErrorCodes.VisitEndTimeRequired),
                ("visits[0].purpose", ErrorCodes.VisitPurposeRequired),
                ("visits[1].endTime", ErrorCodes.VisitEndNotAfterStart),
                ("visits[1].purpose", ErrorCodes.VisitPurposeTooLong),
                ("visits[2].purpose", ErrorCodes.VisitPurposeInvalid),
            ],
            await AssertValidationFailedAsync(tooLong));

        using var invalid = await SendAsync(client, provider, HttpMethod.Post, JobsUrl, new
        {
            customerId,
            address = "12 Main St @ the back",
            description = "Fix\nsink",
            visits = Enumerable.Range(1, 6).Select(day => Visit(Day(day), "08:00:00", "09:00:00", "Inspect the leak")).ToArray(),
        });
        Assert.Equal(
            [
                ("address", ErrorCodes.JobAddressInvalid),
                ("description", ErrorCodes.JobDescriptionInvalid),
                ("visits", ErrorCodes.JobTooManyVisits),
            ],
            await AssertValidationFailedAsync(invalid));

        Assert.Equal(0, await CountJobsAsync(factory, provider));
    }

    [Fact]
    public async Task A_null_Visit_entry_gets_every_Visit_required_error_at_its_index_and_saves_nothing()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var customerId = await CreateCustomerAsync(client, provider);

        using var response = await SendAsync(client, provider, HttpMethod.Post, JobsUrl, new
        {
            customerId,
            description = "Fix kitchen sink",
            visits = new object?[] { Visit(Day(1), "08:00:00", "09:00:00", "Inspect the leak"), null },
        });

        Assert.Equal(
            [
                ("visits[1].date", ErrorCodes.VisitDateRequired),
                ("visits[1].startTime", ErrorCodes.VisitStartTimeRequired),
                ("visits[1].endTime", ErrorCodes.VisitEndTimeRequired),
                ("visits[1].purpose", ErrorCodes.VisitPurposeRequired),
            ],
            await AssertValidationFailedAsync(response));
        Assert.Equal(0, await CountJobsAsync(factory, provider));
    }

    [Fact]
    public async Task Two_Visits_in_the_same_slot_come_back_in_the_order_they_were_sent_from_the_create_and_the_read()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var customerId = await CreateCustomerAsync(client, provider);

        using var created = await SendAsync(client, provider, HttpMethod.Post, JobsUrl, new
        {
            customerId,
            description = "Fix kitchen sink",
            visits = new object[]
            {
                Visit(Day(1), "09:00:00", "10:00:00", "Replace the valve"),
                Visit(Day(1), "09:00:00", "11:00:00", "Fit the new tap"),
            },
        });

        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        var job = await ReadJsonAsync(created);
        Assert.Equal(["Replace the valve", "Fit the new tap"], Purposes(job));

        // The entered order breaks the tie, so the pair comes back as sent in every answer.
        using var read = await SendAsync(client, provider, HttpMethod.Get, created.Headers.Location!.AbsolutePath);
        var readJob = await AssertOkNoStoreAsync(read);
        Assert.Equal(["Replace the valve", "Fit the new tap"], Purposes(readJob));
        Assert.Equal(job.ToString(), readJob.ToString());

        static string[] Purposes(JsonElement job) =>
            [.. job.GetProperty("visits").EnumerateArray().Select(visit => visit.GetProperty("purpose").GetString()!)];
    }

    [Fact]
    public async Task A_Visit_before_today_is_date_in_past_on_its_date_and_saves_nothing()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var customerId = await CreateCustomerAsync(client, provider);

        using var response = await SendAsync(client, provider, HttpMethod.Post, JobsUrl, new
        {
            customerId,
            description = "Fix kitchen sink",
            visits = new object[]
            {
                Visit(Day(1), "08:00:00", "09:00:00", "Inspect the leak"),
                Visit(Day(-1), "08:00:00", "09:00:00", "Replace the valve"),
            },
        });

        Assert.Equal([("visits[1].date", ErrorCodes.VisitDateInPast)], await AssertValidationFailedAsync(response));
        Assert.Equal(0, await CountJobsAsync(factory, provider));
    }

    // Passes with the stub already: model binding refuses the body before the action runs.
    [Fact]
    public async Task A_date_that_is_not_a_date_makes_the_body_unreadable_and_returns_validation_failed_without_field_errors()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);

        using var response = await SendAsync(client, provider, HttpMethod.Post, JobsUrl, new
        {
            customerId = Guid.NewGuid(),
            description = "Fix kitchen sink",
            visits = new object[] { Visit("tomorrow", "08:00:00", "09:00:00", "Inspect the leak") },
        });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var problem = await ReadJsonAsync(response);
        Assert.Equal(ErrorCodes.ValidationFailed, problem.GetProperty("code").GetString());
        Assert.True(!problem.TryGetProperty("errors", out var errors) || errors.ValueKind == JsonValueKind.Null);
    }

    [Fact]
    public async Task A_missing_or_another_Providers_Customer_is_customer_not_found_on_customerId_and_saves_nothing()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var providerA = await SignUpAsync(client);
        var providerB = await SignUpAsync(client);
        var customerOfA = await CreateCustomerAsync(client, providerA);

        using var foreign = await SendAsync(client, providerB, HttpMethod.Post, JobsUrl, ValidJob(customerOfA));
        Assert.Equal([("customerId", ErrorCodes.JobCustomerNotFound)], await AssertValidationFailedAsync(foreign));

        using var missing = await SendAsync(client, providerB, HttpMethod.Post, JobsUrl, ValidJob(Guid.NewGuid()));
        Assert.Equal([("customerId", ErrorCodes.JobCustomerNotFound)], await AssertValidationFailedAsync(missing));

        Assert.Equal(0, await CountJobsAsync(factory, providerB));
        Assert.Equal(0, await CountJobsAsync(factory, providerA));
    }

    [Fact]
    public async Task Another_Providers_Job_returns_the_same_404_as_a_missing_id()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var providerA = await SignUpAsync(client);
        var providerB = await SignUpAsync(client);
        var jobOfA = await CreateJobAsync(client, providerA, ValidJob(await CreateCustomerAsync(client, providerA)));

        using var missingRead = await SendAsync(client, providerB, HttpMethod.Get, $"{JobsUrl}/{Guid.NewGuid()}");
        var missingBody = await AssertNotFoundProblemAsync(missingRead);

        using var read = await SendAsync(client, providerB, HttpMethod.Get, $"{JobsUrl}/{jobOfA}");
        Assert.Equal(missingBody, await AssertNotFoundProblemAsync(read));

        using var own = await SendAsync(client, providerA, HttpMethod.Get, $"{JobsUrl}/{jobOfA}");
        Assert.Equal(jobOfA, (await AssertOkNoStoreAsync(own)).GetProperty("id").GetGuid());
    }

    [Fact]
    public async Task The_Job_keeps_its_address_when_the_Customers_Address_is_edited_later()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var customerId = await CreateCustomerAsync(client, provider, new
        {
            name = "Linda",
            email = "l@example.com",
            addresses = new object[] { new { text = "12 Main St, Apt #4", label = "Home" } },
        });
        var jobId = await CreateJobAsync(client, provider, ValidJob(customerId) with { Address = "12 Main St, Apt #4" });

        using var edited = await SendAsync(client, provider, HttpMethod.Put, $"{CustomersUrl}/{customerId}", new
        {
            name = "Linda Brooks",
            email = "l@example.com",
            addresses = new object[] { new { text = "99 Oak Ave", label = "Home" } },
            version = 0,
        });
        Assert.Equal(HttpStatusCode.OK, edited.StatusCode);

        // The address is the Job's own copy; the Customer's contact details are read as they are now.
        using var read = await SendAsync(client, provider, HttpMethod.Get, $"{JobsUrl}/{jobId}");
        var job = await AssertOkNoStoreAsync(read);
        Assert.Equal("12 Main St, Apt #4", job.GetProperty("address").GetString());
        Assert.Equal("Linda Brooks", job.GetProperty("customer").GetProperty("name").GetString());
    }

    [Fact]
    public async Task A_blank_address_is_null_and_a_Customer_without_a_phone_has_a_null_phone()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);

        // The Customer has an Address, so a blank Job address is not filled in from it on the server.
        var customerId = await CreateCustomerAsync(client, provider, new
        {
            name = "Linda",
            email = "l@example.com",
            addresses = new object[] { new { text = "12 Main St, Apt #4", label = "Home" } },
        });

        using var created = await SendAsync(client, provider, HttpMethod.Post, JobsUrl, ValidJob(customerId) with { Address = "   " });

        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        var job = await ReadJsonAsync(created);
        Assert.Equal(JsonValueKind.Null, job.GetProperty("address").ValueKind);
        Assert.Equal(JsonValueKind.Null, job.GetProperty("customer").GetProperty("phone").ValueKind);
    }

    [Fact]
    public async Task An_archived_Customer_can_get_a_new_Job()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var customerId = await CreateCustomerAsync(client, provider);
        using (var archived = await SendAsync(client, provider, HttpMethod.Post, $"{CustomersUrl}/{customerId}/archive"))
        {
            Assert.Equal(HttpStatusCode.OK, archived.StatusCode);
        }

        using var created = await SendAsync(client, provider, HttpMethod.Post, JobsUrl, ValidJob(customerId));

        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        Assert.Equal(customerId, (await ReadJsonAsync(created)).GetProperty("customer").GetProperty("id").GetGuid());
    }

    [Fact]
    public async Task A_body_cannot_choose_the_owner_the_status_the_version_or_the_creation_day()
    {
        // These fields are not part of the contract and are ignored: the Job belongs to the signed-in Provider, is
        // Active, has version 0 and is created today in the Provider's time zone.
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(clock);
        using var client = factory.CreateClient();
        var providerA = await SignUpAsync(client);
        var providerB = await SignUpAsync(client);
        var customerOfB = await CreateCustomerAsync(client, providerB);

        using var created = await SendAsync(client, providerB, HttpMethod.Post, JobsUrl, new
        {
            customerId = customerOfB,
            description = "Fix kitchen sink",
            visits = new object[] { Visit(Day(1), "08:00:00", "09:00:00", "Inspect the leak") },
            providerId = providerA.Id,
            status = "Canceled",
            version = 5,
            createdOn = "2020-01-01",
        });

        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        var job = await ReadJsonAsync(created);
        Assert.Equal("Active", job.GetProperty("status").GetString());
        Assert.Equal(0, job.GetProperty("version").GetInt32());
        Assert.Equal(TodayIn(TimeZoneId, clock), job.GetProperty("createdOn").GetString());
        var id = job.GetProperty("id").GetGuid();
        using var readB = await SendAsync(client, providerB, HttpMethod.Get, $"{JobsUrl}/{id}");
        Assert.Equal(id, (await AssertOkNoStoreAsync(readB)).GetProperty("id").GetGuid());
        using var readA = await SendAsync(client, providerA, HttpMethod.Get, $"{JobsUrl}/{id}");
        await AssertNotFoundProblemAsync(readA);
    }

    // Passes with the stub already: the fallback authorization policy answers before any action runs.
    [Theory]
    [InlineData("POST", JobsUrl)]
    [InlineData("GET", "/api/jobs/00000000-0000-0000-0000-000000000001")]
    public async Task No_token_returns_401(string method, string path)
    {
        using var factory = new ApiFactory();
        using var client = factory.CreateClient();
        using var request = new HttpRequestMessage(new HttpMethod(method), path)
        {
            Content = method == "GET" ? null : new StringContent("{}", Encoding.UTF8, "application/json"),
        };

        using var response = await client.SendAsync(request);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        using var problem = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.Equal(ErrorCodes.Unauthorized, problem.RootElement.GetProperty("code").GetString());
    }

    internal static object Visit(string date, string startTime, string endTime, string purpose) =>
        new { date, startTime, endTime, purpose };

    private static JobBody ValidJob(Guid customerId) =>
        new(customerId, null, "Fix kitchen sink", [Visit(Day(1), "08:00:00", "09:00:00", "Inspect the leak")]);

    /// <summary>
    /// Today in <see cref="TimeZoneId"/> on <paramref name="clock"/> (the system clock by default) plus
    /// <paramref name="offset"/> days, as the API writes a date. The server refuses
    /// a Visit before today (decision E2), so valid dates use an offset of 1 or more: a day that is still in the future if
    /// midnight passes during the test.
    /// </summary>
    internal static string Day(int offset, TimeProvider? clock = null) =>
        DateOnly.ParseExact(TodayIn(TimeZoneId, clock ?? TimeProvider.System), "yyyy-MM-dd", CultureInfo.InvariantCulture)
            .AddDays(offset)
            .ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);

    /// <summary>The day <paramref name="clock"/> shows in <paramref name="timeZoneId"/>, as the API writes a date.</summary>
    private static string TodayIn(string timeZoneId, TimeProvider clock) =>
        TimeZoneInfo.ConvertTime(clock.GetUtcNow(), TimeZoneInfo.FindSystemTimeZoneById(timeZoneId))
            .ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);

    private static string[] PropertyNames(JsonElement element) =>
        [.. element.EnumerateObject().Select(property => property.Name).Order(StringComparer.Ordinal)];

    private static async Task<Guid> CreateCustomerAsync(HttpClient client, SignedUpProvider provider, object? card = null)
    {
        using var created = await SendAsync(client, provider, HttpMethod.Post, CustomersUrl, card ?? new { name = "Linda", email = "l@example.com" });
        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        return (await ReadJsonAsync(created)).GetProperty("id").GetGuid();
    }

    private static async Task<Guid> CreateJobAsync(HttpClient client, SignedUpProvider provider, object job)
    {
        using var created = await SendAsync(client, provider, HttpMethod.Post, JobsUrl, job);
        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        return (await ReadJsonAsync(created)).GetProperty("id").GetGuid();
    }

    /// <summary>The Provider's Jobs in the database, read past the API, so a refused create is proven to save nothing.</summary>
    private static async Task<int> CountJobsAsync(ApiFactory factory, SignedUpProvider provider)
    {
        await using var scope = factory.Services.CreateAsyncScope();
        var dbContext = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        return await dbContext.Database
            .SqlQuery<int>($"SELECT COUNT(*) AS [Value] FROM Jobs WHERE ProviderId = {provider.Id}")
            .SingleAsync();
    }

    internal static async Task<HttpResponseMessage> SendAsync(
        HttpClient client,
        SignedUpProvider provider,
        HttpMethod method,
        string path,
        object? body = null)
    {
        using var request = new HttpRequestMessage(method, path)
        {
            Content = body is null ? null : JsonContent.Create(body),
        };
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", provider.AccessToken);
        return await client.SendAsync(request);
    }

    internal static async Task<JsonElement> ReadJsonAsync(HttpResponseMessage response)
    {
        using var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        return json.RootElement.Clone();
    }

    /// <summary>Checks a 200 answer with <c>no-store</c> and returns its body.</summary>
    private static async Task<JsonElement> AssertOkNoStoreAsync(HttpResponseMessage response)
    {
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.True(response.Headers.CacheControl?.NoStore);
        return await ReadJsonAsync(response);
    }

    /// <summary>Checks a 400 <c>validation.failed</c> answer with <c>no-store</c> and returns its field errors.</summary>
    internal static async Task<(string Field, string Code)[]> AssertValidationFailedAsync(HttpResponseMessage response)
    {
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal(ApiProblems.ContentType, response.Content.Headers.ContentType?.MediaType);
        Assert.True(response.Headers.CacheControl?.NoStore);
        using var problem = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.Equal(ErrorCodes.ValidationFailed, problem.RootElement.GetProperty("code").GetString());
        return
        [
            .. problem.RootElement.GetProperty("errors").EnumerateArray()
                .Select(error => (error.GetProperty("field").GetString()!, error.GetProperty("code").GetString()!)),
        ];
    }

    internal static async Task<string> AssertNotFoundProblemAsync(HttpResponseMessage response)
    {
        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal(ApiProblems.ContentType, response.Content.Headers.ContentType?.MediaType);
        Assert.True(response.Headers.CacheControl?.NoStore);

        var body = await response.Content.ReadAsStringAsync();
        using var problem = JsonDocument.Parse(body);
        Assert.Equal(ErrorCodes.NotFound, problem.RootElement.GetProperty("code").GetString());
        return body;
    }

    private static async Task<ApiFactory> DatabaseFactoryAsync(TimeProvider? clock = null) => new(
        connectionString: await SqlServerTestDatabase.GetConnectionStringAsync(),
        configureServices: services =>
        {
            if (clock is not null)
            {
                services.AddSingleton(clock);
            }
        });

    /// <summary>Signs a new Provider up through the API in <see cref="TimeZoneId"/>; the Provider id is read from its access token.</summary>
    internal static async Task<SignedUpProvider> SignUpAsync(HttpClient client)
    {
        var email = $"jobs.{Guid.NewGuid():N}@example.com";
        using var response = await client.PostAsJsonAsync(SignUpUrl, new { email, password = Password, timeZoneId = TimeZoneId });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);

        var tokens = (await response.Content.ReadFromJsonAsync<Tokens>())!;
        var providerId = Guid.Parse(new JsonWebToken(tokens.AccessToken).GetClaim(JwtTokenService.ProviderIdClaim).Value);
        return new SignedUpProvider(providerId, tokens.AccessToken);
    }

    /// <summary>A create body that a test can change with <c>with</c>; sent with camelCase names.</summary>
    private sealed record JobBody(Guid CustomerId, string? Address, string Description, object[] Visits);

    internal sealed record SignedUpProvider(Guid Id, string AccessToken);

    private sealed record Tokens(string AccessToken, string RefreshToken);
}