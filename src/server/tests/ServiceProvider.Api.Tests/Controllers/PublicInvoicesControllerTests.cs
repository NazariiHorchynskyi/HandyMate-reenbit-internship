using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;

using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

using ServiceProvider.Api.Errors;
using ServiceProvider.Api.Tests.TestSupport;
using ServiceProvider.Infrastructure.Persistence;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Api.Tests.Controllers;

/// <summary>
/// <c>GET /api/public/invoices/{token}</c> and <c>/version</c> (Story 5.9, Design Note 5.9-T1), the twin of
/// <see cref="PublicEstimatesControllerTests"/>: anonymous, one 404 and 410, the three headers on every answer, one rate limit shared
/// with the Estimate routes. The answers no story writes yet (Paid, Rejected, a revise, an edit) are set with SQL.
/// </summary>
public sealed partial class PublicInvoicesControllerTests
{
    private const string Password = "Password1";
    private const string TimeZoneId = "America/Chicago";
    private static readonly string[] ItemNames = ["name", "quantity", "taxable", "type", "unitPrice"];
    private static readonly string[] VersionNames = ["version"];
    private static readonly string[] ViewNames =
        ["company", "createdOn", "customer", "customerComment", "items", "jobTitle", "number", "paidOn", "paymentMethod", "rejectedOn", "subtotal", "tax", "taxName", "taxRate", "total", "version"];

    [Fact]
    public async Task A_working_link_returns_200_with_the_Customer_view_only_without_signing_in_and_the_version_route_the_same_version()
    {
        using var factory = await FactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var (accessToken, token, invoiceId) = await MakeLinkAsync(client);

        // An Expense of the Job is the Provider's own (Story 6.4): the Customer never sees it or the profit.
        var jobId = (await SendAsync(client, accessToken, HttpMethod.Get, $"/api/invoices/{invoiceId}")).GetProperty("jobId").GetGuid();
        await SendAsync(client, accessToken, HttpMethod.Post, $"/api/jobs/{jobId}/expenses", new { name = "Dumpster rental", amount = 60m });
        await ExecuteAsync(factory, $"""
            UPDATE Jobs SET Address = '12 Main St' WHERE Id = {jobId};
            INSERT INTO CustomerPhones (CustomerId, Position, Number) SELECT CustomerId, 0, '5552345678' FROM Jobs WHERE Id = {jobId};
            """);

        // A bad access token sent along is ignored.
        using var request = new HttpRequestMessage(HttpMethod.Get, Url(token));
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", "not-a-token");
        using var response = await client.SendAsync(request);
        using var version = await client.GetAsync($"{Url(token)}/version");

        var view = await ReadAsync(response, HttpStatusCode.OK);
        Assert.Equal(ViewNames, Names(view));
        Assert.Equal(("I-0001", "Fix kitchen sink"), (view.GetProperty("number").GetString(), view.GetProperty("jobTitle").GetString()));
        Assert.Equal(("Test Customer", "12 Main St", "5552345678"), (view.GetProperty("customer").GetProperty("name").GetString(), view.GetProperty("customer").GetProperty("address").GetString(), view.GetProperty("customer").GetProperty("phone").GetString()));
        Assert.Equal(90m, view.GetProperty("subtotal").GetDecimal());
        Assert.Equal((JsonValueKind.Null, JsonValueKind.Null, JsonValueKind.Null, JsonValueKind.Null), (
            view.GetProperty("paidOn").ValueKind, view.GetProperty("paymentMethod").ValueKind, view.GetProperty("rejectedOn").ValueKind, view.GetProperty("customerComment").ValueKind));
        var items = view.GetProperty("items").EnumerateArray().Single();
        Assert.Equal(ItemNames, Names(items));
        var raw = view.ToString();
        foreach (var forbidden in new[] { "status", "notes", "email", "expense", "dumpster", "profit", "\"id\"" })
        {
            Assert.DoesNotContain(forbidden, raw, StringComparison.OrdinalIgnoreCase);
        }

        var poll = await ReadAsync(version, HttpStatusCode.OK);
        Assert.Equal(view.GetProperty("version").GetInt32(), poll.GetProperty("version").GetInt32());
        Assert.Equal(VersionNames, Names(poll));
    }

    [Fact]
    public async Task With_nothing_taxable_the_tax_name_rate_and_amount_are_null_and_the_stored_tax_and_total_are_shown_otherwise()
    {
        using var factory = await FactoryAsync();
        using var client = factory.CreateClient();
        var (_, token, invoiceId) = await MakeLinkAsync(client);

        using var plain = await client.GetAsync(Url(token));

        var none = await ReadAsync(plain, HttpStatusCode.OK);
        Assert.Equal(
            (JsonValueKind.Null, JsonValueKind.Null, JsonValueKind.Null),
            (none.GetProperty("taxName").ValueKind, none.GetProperty("taxRate").ValueKind, none.GetProperty("tax").ValueKind));

        await ExecuteAsync(factory, $"UPDATE Invoices SET TaxName = 'Sales tax', TaxRate = 8.875, Tax = 7.99, Total = 97.99 WHERE Id = {invoiceId}");
        using var taxed = await client.GetAsync(Url(token));

        var view = await ReadAsync(taxed, HttpStatusCode.OK);
        Assert.Equal(("Sales tax", 8.875m, 7.99m, 90m, 97.99m), (
            view.GetProperty("taxName").GetString(),
            view.GetProperty("taxRate").GetDecimal(),
            view.GetProperty("tax").GetDecimal(),
            view.GetProperty("subtotal").GetDecimal(),
            view.GetProperty("total").GetDecimal()));
    }

    [Fact]
    public async Task A_failure_under_api_public_invoices_is_a_500_that_still_carries_the_three_headers()
    {
        using var factory = ApiFactory.Shared();
        using var client = factory.CreateClient();

        using var response = await client.GetAsync(Url(TokenLike()));

        Assert.Equal(HttpStatusCode.InternalServerError, response.StatusCode);
        AssertHeaders(response);
    }

    [Fact]
    public async Task Unknown_wrong_case_badly_shaped_and_deleted_tokens_give_the_same_404_body_on_both_routes()
    {
        using var factory = await FactoryAsync();
        using var client = factory.CreateClient();
        var (_, token, _) = await MakeLinkAsync(client);
        var (_, deletedToken, deletedId) = await MakeLinkAsync(client);
        await ExecuteAsync(factory, $"DELETE FROM InvoiceLineItems WHERE InvoiceId = {deletedId}");
        await ExecuteAsync(factory, $"DELETE FROM Invoices WHERE Id = {deletedId}");
        var swapped = new string([.. token.Select(character => char.IsAsciiLetterLower(character) ? char.ToUpperInvariant(character) : char.ToLowerInvariant(character))]);
        var bodies = new List<string>();

        foreach (var candidate in new[] { TokenLike(), swapped, "short", new string('a', 23), deletedToken })
        {
            foreach (var path in new[] { Url(candidate), $"{Url(candidate)}/version" })
            {
                using var response = await client.GetAsync(path);
                Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
                AssertHeaders(response);
                var body = await response.Content.ReadAsStringAsync();
                Assert.Equal(ErrorCodes.InvoiceLinkExpired, JsonDocument.Parse(body).RootElement.GetProperty("code").GetString());
                bodies.Add(body);
            }
        }

        Assert.Single(bodies.Distinct(StringComparer.Ordinal));
    }

    [Fact]
    public async Task An_Estimate_token_does_not_open_an_Invoice_route_and_the_other_way_round()
    {
        using var factory = await FactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var (_, invoiceToken, _) = await MakeLinkAsync(client);

        using var response = await client.GetAsync($"/api/public/estimates/{invoiceToken}");

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal(ErrorCodes.EstimateLinkExpired, (await ReadAsync(response, HttpStatusCode.NotFound)).GetProperty("code").GetString());
    }

    [Fact]
    public async Task A_Pending_link_is_404_from_its_expiry_and_with_no_link_time_and_Generate_link_with_the_same_token_opens_it_again()
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await FactoryAsync(clock);
        using var client = factory.CreateClient();
        var (accessToken, token, invoiceId) = await MakeLinkAsync(client);
        await ExecuteAsync(factory, $"UPDATE Invoices SET LinkExpiresAt = {clock.GetUtcNow()} WHERE Id = {invoiceId}");

        using var expired = await client.GetAsync(Url(token));
        using var expiredVersion = await client.GetAsync($"{Url(token)}/version");

        Assert.Equal(ErrorCodes.InvoiceLinkExpired, (await ReadAsync(expired, HttpStatusCode.NotFound)).GetProperty("code").GetString());
        Assert.Equal(HttpStatusCode.NotFound, expiredVersion.StatusCode);
        await ExecuteAsync(factory, $"UPDATE Invoices SET LinkExpiresAt = NULL WHERE Id = {invoiceId}");
        using var noTime = await client.GetAsync(Url(token));
        Assert.Equal(HttpStatusCode.NotFound, noTime.StatusCode);

        var link = await SendAsync(client, accessToken, HttpMethod.Post, $"/api/invoices/{invoiceId}/link");
        Assert.Equal(token, link.GetProperty("link").GetString()!.Split("/i/")[1]);
        using var again = await client.GetAsync(Url(token));
        await ReadAsync(again, HttpStatusCode.OK);
    }

    [Fact]
    public async Task Canceling_the_Job_gives_410_with_no_data_and_moving_it_back_to_Active_gives_404_until_Generate_link()
    {
        using var factory = await FactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var (accessToken, token, invoiceId) = await MakeLinkAsync(client);
        var jobId = await JobIdOfAsync(factory, invoiceId);

        var canceledJob = await SendAsync(client, accessToken, HttpMethod.Post, $"/api/jobs/{jobId}/cancel", new { version = 0 });
        using var canceled = await client.GetAsync(Url(token));
        using var canceledVersion = await client.GetAsync($"{Url(token)}/version");

        var problem = await ReadAsync(canceled, HttpStatusCode.Gone);
        Assert.Equal(ErrorCodes.InvoiceCanceled, problem.GetProperty("code").GetString());
        Assert.DoesNotContain("I-0001", problem.ToString(), StringComparison.Ordinal);
        Assert.Equal(HttpStatusCode.Gone, canceledVersion.StatusCode);
        AssertHeaders(canceledVersion);

        await SendAsync(client, accessToken, HttpMethod.Post, $"/api/jobs/{jobId}/move-to-active", new { version = canceledJob.GetProperty("version").GetInt32() });
        using var active = await client.GetAsync(Url(token));
        Assert.Equal(HttpStatusCode.NotFound, active.StatusCode);

        await SendAsync(client, accessToken, HttpMethod.Post, $"/api/invoices/{invoiceId}/link");
        using var reopened = await client.GetAsync(Url(token));
        await ReadAsync(reopened, HttpStatusCode.OK);
    }

    [Fact]
    public async Task A_Canceled_Invoice_is_410_whatever_the_link_time()
    {
        using var factory = await FactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var (_, token, invoiceId) = await MakeLinkAsync(client);

        foreach (var expiry in new[] { "DATEADD(day, -30, SYSDATETIMEOFFSET())", "DATEADD(day, 30, SYSDATETIMEOFFSET())", "NULL" })
        {
#pragma warning disable EF1002 // Fixed text from this test, no input.
            await ExecuteRawAsync(factory, $"UPDATE Invoices SET Status = 'Canceled', LinkExpiresAt = {expiry} WHERE Id = '{invoiceId}'");
#pragma warning restore EF1002
            using var canceled = await client.GetAsync(Url(token));
            Assert.Equal(ErrorCodes.InvoiceCanceled, (await ReadAsync(canceled, HttpStatusCode.Gone)).GetProperty("code").GetString());
        }
    }

    [Fact]
    public async Task A_Paid_Invoice_is_shown_with_paidOn_long_after_its_link_expired()
    {
        using var factory = await FactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var (_, token, invoiceId) = await MakeLinkAsync(client);
        await ExecuteAsync(factory, $"UPDATE Invoices SET Status = 'Paid', PaidOn = '2026-12-03', LinkExpiresAt = DATEADD(day, -30, SYSDATETIMEOFFSET()) WHERE Id = {invoiceId}");

        using var response = await client.GetAsync(Url(token));
        using var version = await client.GetAsync($"{Url(token)}/version");

        var view = await ReadAsync(response, HttpStatusCode.OK);
        Assert.Equal("2026-12-03", view.GetProperty("paidOn").GetString());
        Assert.Equal(JsonValueKind.Null, view.GetProperty("rejectedOn").ValueKind);
        await ReadAsync(version, HttpStatusCode.OK);
    }

    [Fact]
    public async Task A_Rejected_Invoice_is_shown_with_rejectedOn_and_the_comment_long_after_its_link_expired_and_with_no_link_time()
    {
        using var factory = await FactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var (_, token, invoiceId) = await MakeLinkAsync(client);

        foreach (var expiry in new[] { "DATEADD(day, -30, SYSDATETIMEOFFSET())", "NULL" })
        {
#pragma warning disable EF1002 // Fixed text from this test, no input.
            await ExecuteRawAsync(factory, $"UPDATE Invoices SET Status = 'Rejected', RejectedOn = '2026-12-04', CustomerComment = 'Too high', LinkExpiresAt = {expiry} WHERE Id = '{invoiceId}'");
#pragma warning restore EF1002
            using var response = await client.GetAsync(Url(token));

            var view = await ReadAsync(response, HttpStatusCode.OK);
            Assert.Equal(("2026-12-04", "Too high"), (view.GetProperty("rejectedOn").GetString(), view.GetProperty("customerComment").GetString()));
            Assert.Equal((JsonValueKind.Null, JsonValueKind.Null), (view.GetProperty("paidOn").ValueKind, view.GetProperty("paymentMethod").ValueKind));
        }
    }

    [Fact]
    public async Task A_revised_Pending_Invoice_with_a_stored_comment_and_a_new_link_time_is_200_with_no_comment()
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await FactoryAsync(clock);
        using var client = factory.CreateClient();
        var (_, token, invoiceId) = await MakeLinkAsync(client);
        var newExpiry = clock.GetUtcNow().AddDays(7);
        await ExecuteAsync(factory, $"UPDATE Invoices SET CustomerComment = 'Too high', RejectedOn = NULL, LinkExpiresAt = {newExpiry} WHERE Id = {invoiceId}");

        using var response = await client.GetAsync(Url(token));

        var view = await ReadAsync(response, HttpStatusCode.OK);
        Assert.Equal((JsonValueKind.Null, JsonValueKind.Null), (view.GetProperty("customerComment").ValueKind, view.GetProperty("rejectedOn").ValueKind));
        Assert.DoesNotContain("Too high", view.ToString(), StringComparison.Ordinal);
    }

    [Fact]
    public async Task A_raised_stored_version_is_what_both_routes_return_and_the_other_Provider_changes_nothing()
    {
        using var factory = await FactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var (_, token, invoiceId) = await MakeLinkAsync(client);
        var (_, otherToken, _) = await MakeLinkAsync(client);
        await ExecuteAsync(factory, $"UPDATE Invoices SET Version = 4 WHERE Id = {invoiceId}");

        using var response = await client.GetAsync(Url(token));
        using var version = await client.GetAsync($"{Url(token)}/version");

        Assert.Equal(4, (await ReadAsync(response, HttpStatusCode.OK)).GetProperty("version").GetInt32());
        Assert.Equal(4, (await ReadAsync(version, HttpStatusCode.OK)).GetProperty("version").GetInt32());

        using var otherResponse = await client.GetAsync(Url(otherToken));
        using var otherVersion = await client.GetAsync($"{Url(otherToken)}/version");
        Assert.Equal(0, (await ReadAsync(otherResponse, HttpStatusCode.OK)).GetProperty("version").GetInt32());
        Assert.Equal(0, (await ReadAsync(otherVersion, HttpStatusCode.OK)).GetProperty("version").GetInt32());
    }

    [Fact]
    public async Task A_rename_of_the_Job_shows_at_once_and_does_not_change_the_version()
    {
        using var factory = await FactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var (_, token, invoiceId) = await MakeLinkAsync(client);
        var jobId = await JobIdOfAsync(factory, invoiceId);
        await ExecuteAsync(factory, $"UPDATE Jobs SET Description = 'Renamed job' WHERE Id = {jobId}");

        using var response = await client.GetAsync(Url(token));

        var view = await ReadAsync(response, HttpStatusCode.OK);
        Assert.Equal(("Renamed job", 0), (view.GetProperty("jobTitle").GetString(), view.GetProperty("version").GetInt32()));
    }

    [Fact]
    public async Task The_company_logo_link_is_in_the_view_without_signing_in()
    {
        using var factory = await FactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var (_, token, invoiceId) = await MakeLinkAsync(client);
        await ExecuteAsync(factory, $"UPDATE Providers SET LogoBlobName = 'p/logo.png' WHERE Id = (SELECT ProviderId FROM Invoices WHERE Id = {invoiceId})");

        using var response = await client.GetAsync(Url(token));

        var view = await ReadAsync(response, HttpStatusCode.OK);
        Assert.Equal($"{FakeFileStorage.LinkPrefix}logos/p/logo.png?sig=fake", view.GetProperty("company").GetProperty("logoUrl").GetString());
    }

    [Fact]
    public async Task The_61st_request_in_a_minute_from_one_IP_is_429_and_the_Estimate_and_Invoice_routes_share_one_counter()
    {
        using var factory = await FactoryAsync(settings: new Dictionary<string, string?> { ["RateLimiting:PublicEstimate:PermitLimit"] = "4" });
        using var client = factory.CreateClient();
        var token = TokenLike();

        for (var i = 0; i < 2; i++)
        {
            using var estimate = await client.GetAsync($"/api/public/estimates/{token}");
            using var invoice = await client.GetAsync(i == 0 ? Url(token) : $"{Url(token)}/version");
            Assert.Equal(HttpStatusCode.NotFound, estimate.StatusCode);
            Assert.Equal(HttpStatusCode.NotFound, invoice.StatusCode);
        }

        using var limited = await client.GetAsync(Url(token));
        Assert.Equal(HttpStatusCode.TooManyRequests, limited.StatusCode);
        AssertHeaders(limited);
        using var limitedEstimate = await client.GetAsync($"/api/public/estimates/{token}");
        Assert.Equal(HttpStatusCode.TooManyRequests, limitedEstimate.StatusCode);
        using var other = await client.GetAsync("/api/status");
        Assert.NotEqual(HttpStatusCode.TooManyRequests, other.StatusCode);
    }

    [Fact]
    public async Task Every_answer_under_api_public_invoices_carries_the_three_headers_also_for_200()
    {
        using var factory = await FactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var (_, token, _) = await MakeLinkAsync(client);

        using var response = await client.GetAsync(Url(token));

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        AssertHeaders(response);
    }

    private static string[] Names(JsonElement element) => [.. element.EnumerateObject().Select(property => property.Name).Order(StringComparer.Ordinal)];

    private static string Url(string token) => $"/api/public/invoices/{token}";

    private static string TokenLike() => "AbCdEfGhIjKlMnOpQrSt-_";

    private static void AssertHeaders(HttpResponseMessage response)
    {
        Assert.True(response.Headers.CacheControl?.NoStore);
        Assert.Equal("noindex", Assert.Single(response.Headers.GetValues("X-Robots-Tag")));
        Assert.Equal("no-referrer", Assert.Single(response.Headers.GetValues("Referrer-Policy")));
    }

    private static async Task<JsonElement> ReadAsync(HttpResponseMessage response, HttpStatusCode expected)
    {
        Assert.Equal(expected, response.StatusCode);
        AssertHeaders(response);
        using var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        return json.RootElement.Clone();
    }

    private static async Task<ApiFactory> FactoryAsync(TimeProvider? clock = null, IReadOnlyDictionary<string, string?>? settings = null, bool useClockForAccessTokens = false) => new(
        connectionString: await SqlServerTestDatabase.GetConnectionStringAsync(),
        settings: settings,
        configureServices: services =>
        {
            if (clock is not null)
            {
                services.AddSingleton(clock);

                // Opt-in: the access token's lifetime is checked against the fake clock, as JwtTokenService issues it, so a test can
                // sign in at any fake moment.
                if (useClockForAccessTokens)
                {
                    services.PostConfigure<JwtBearerOptions>(JwtBearerDefaults.AuthenticationScheme, options => options.TokenValidationParameters.LifetimeValidator = (notBefore, expires, _, parameters) =>
                        {
                            var now = clock.GetUtcNow();
                            return (notBefore is null || notBefore.Value - parameters.ClockSkew <= now) && (expires is null || expires.Value + parameters.ClockSkew >= now);
                        });
                }
            }
        });

    private static async Task ExecuteAsync(ApiFactory factory, FormattableString sql)
    {
        await using var scope = factory.Services.CreateAsyncScope();
        await scope.ServiceProvider.GetRequiredService<AppDbContext>().Database.ExecuteSqlAsync(sql);
    }

    private static async Task ExecuteRawAsync(ApiFactory factory, string sql)
    {
        await using var scope = factory.Services.CreateAsyncScope();
        await scope.ServiceProvider.GetRequiredService<AppDbContext>().Database.ExecuteSqlRawAsync(sql);
    }

    private static async Task<Guid> JobIdOfAsync(ApiFactory factory, Guid invoiceId)
    {
        await using var scope = factory.Services.CreateAsyncScope();
        return await scope.ServiceProvider.GetRequiredService<AppDbContext>().Database
            .SqlQuery<Guid>($"SELECT JobId AS [Value] FROM Invoices WHERE Id = {invoiceId}")
            .SingleAsync();
    }

    /// <summary>Signs a Provider up, makes a Customer, a Job and an Invoice with no Estimate and generates its link; returns the access token, the token and the Invoice id.</summary>
    private static async Task<(string AccessToken, string Token, Guid InvoiceId)> MakeLinkAsync(HttpClient client)
    {
        using var signUp = await client.PostAsJsonAsync("/api/auth/sign-up", new { email = $"public.invoice.{Guid.NewGuid():N}@example.com", password = Password, timeZoneId = TimeZoneId });
        Assert.Equal(HttpStatusCode.Created, signUp.StatusCode);
        var accessToken = (await ReadJsonAsync(signUp)).GetProperty("accessToken").GetString()!;

        var customer = await SendAsync(client, accessToken, HttpMethod.Post, "/api/customers", new { name = "Test Customer", email = "l@example.com" });
        var tomorrow = DateTime.UtcNow.AddDays(2).ToString("yyyy-MM-dd", System.Globalization.CultureInfo.InvariantCulture);
        var job = await SendAsync(client, accessToken, HttpMethod.Post, "/api/jobs", new
        {
            customerId = customer.GetProperty("id").GetGuid(),
            description = "Fix kitchen sink",
            visits = new[] { new { date = tomorrow, startTime = "09:00:00", endTime = "10:00:00", purpose = "Inspect the leak" } },
        });
        var jobId = job.GetProperty("id").GetGuid();
        var invoice = await SendAsync(client, accessToken, HttpMethod.Post, $"/api/jobs/{jobId}/invoices", new
        {
            items = new[] { new { name = "Valve", unitPrice = 45m, type = "Material", taxable = false, quantity = 2 } },
        });
        var invoiceId = invoice.GetProperty("id").GetGuid();
        var link = await SendAsync(client, accessToken, HttpMethod.Post, $"/api/invoices/{invoiceId}/link");
        var token = link.GetProperty("link").GetString()!.Split("/i/")[1];
        return (accessToken, token, invoiceId);
    }

    private static async Task<JsonElement> SendAsync(HttpClient client, string accessToken, HttpMethod method, string path, object? body = null)
    {
        using var request = new HttpRequestMessage(method, path) { Content = body is null ? null : JsonContent.Create(body) };
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", accessToken);
        using var response = await client.SendAsync(request);
        Assert.True(response.IsSuccessStatusCode, $"{method} {path} gave {(int)response.StatusCode}.");
        return await ReadJsonAsync(response);
    }

    private static async Task<JsonElement> ReadJsonAsync(HttpResponseMessage response)
    {
        using var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        return json.RootElement.Clone();
    }
}