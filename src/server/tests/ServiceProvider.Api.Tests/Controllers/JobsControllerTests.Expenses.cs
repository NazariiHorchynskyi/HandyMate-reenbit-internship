using System.Net;
using System.Net.Http.Json;
using System.Text.Json;

using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

using ServiceProvider.Api.Errors;
using ServiceProvider.Api.Tests.TestSupport;
using ServiceProvider.Application.Jobs;
using ServiceProvider.Infrastructure.Persistence;

namespace ServiceProvider.Api.Tests.Controllers;

/// <summary>
/// <c>POST /api/jobs/{jobId}/expenses</c> and the Expenses in <c>GET /api/jobs/{id}</c> (Story 6.1, Design Note 6.1-T1): the
/// answer, each error code, the limit of 20 and the race at 19, any Job status, isolation, and no Expense on a Customer's
/// page or in an Invoice.
/// </summary>
public sealed partial class JobsControllerTests
{
    private const string NameField = "name";
    private const string AmountField = "amount";

    [Fact]
    public async Task Add_returns_201_with_the_Expense_and_the_Jobs_Location_and_the_read_lists_it_with_the_total()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var jobId = await NewJobIdAsync(client, provider);

        using var added = await SendAsync(client, provider, HttpMethod.Post, ExpensesUrl(jobId), new { name = "  Mulch  and fuel ", amount = 45.50m });

        Assert.Equal(HttpStatusCode.Created, added.StatusCode);
        Assert.True(added.Headers.CacheControl?.NoStore);
        Assert.Equal($"/api/jobs/{jobId}", added.Headers.Location?.AbsolutePath);
        var expense = await ReadJsonAsync(added);
        Assert.Equal(["amount", "id", "name"], PropertyNames(expense));
        Assert.Equal("Mulch  and fuel", expense.GetProperty("name").GetString());
        Assert.Equal(45.50m, expense.GetProperty("amount").GetDecimal());
        Assert.NotEqual(Guid.Empty, expense.GetProperty("id").GetGuid());

        var job = await GetJobAsync(client, provider, jobId);
        var listed = Assert.Single(ExpensesOf(job));
        Assert.Equal(expense.ToString(), listed.ToString());
        Assert.Equal(45.50m, job.GetProperty("expensesTotal").GetDecimal());
        Assert.True(job.GetProperty("hasExpenses").GetBoolean());
        Assert.True(job.GetProperty("canBeDeleted").GetBoolean());
        Assert.Equal(1, job.GetProperty("version").GetInt32());
    }

    [Fact]
    public async Task The_read_lists_the_Expenses_in_the_order_added_with_their_total()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var jobId = await NewJobIdAsync(client, provider);
        await AddExpenseAsync(client, provider, jobId, "Mulch", 30m);
        await AddExpenseAsync(client, provider, jobId, "Fuel", 12.40m);
        await AddExpenseAsync(client, provider, jobId, "Bags", 5.05m);

        var job = await GetJobAsync(client, provider, jobId);

        Assert.Equal(
            [("Mulch", 30m), ("Fuel", 12.40m), ("Bags", 5.05m)],
            ExpensesOf(job).Select(expense => (expense.GetProperty("name").GetString()!, expense.GetProperty("amount").GetDecimal())));
        Assert.All(ExpensesOf(job), expense => Assert.Equal(["amount", "id", "name"], PropertyNames(expense)));
        Assert.Equal(47.45m, job.GetProperty("expensesTotal").GetDecimal());
        Assert.Equal(3, job.GetProperty("version").GetInt32());
    }

    [Fact]
    public async Task A_Job_without_Expenses_reads_an_empty_list_a_total_of_0_and_no_expenses()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var jobId = await NewJobIdAsync(client, provider);

        var job = await GetJobAsync(client, provider, jobId);

        Assert.Equal(JsonValueKind.Array, job.GetProperty("expenses").ValueKind);
        Assert.Empty(ExpensesOf(job));
        Assert.Equal(0m, job.GetProperty("expensesTotal").GetDecimal());
        Assert.False(job.GetProperty("hasExpenses").GetBoolean());
    }

    [Theory]
    [InlineData(100, "0.01")]
    [InlineData(4, "999999.99")]
    public async Task An_Expense_name_of_100_characters_and_an_amount_from_1_cent_to_999999_99_are_saved(int nameLength, string amount)
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var jobId = await NewJobIdAsync(client, provider);
        var sentName = new string('n', nameLength);
        var sentAmount = decimal.Parse(amount, System.Globalization.CultureInfo.InvariantCulture);

        using var added = await SendAsync(client, provider, HttpMethod.Post, ExpensesUrl(jobId), new { name = sentName, amount = sentAmount });

        Assert.Equal(HttpStatusCode.Created, added.StatusCode);
        var expense = await ReadJsonAsync(added);
        Assert.Equal((sentName, sentAmount), (expense.GetProperty("name").GetString()!, expense.GetProperty("amount").GetDecimal()));
    }

    public static TheoryData<string, string, string> BrokenExpenses => new()
    {
        { """{ "amount": 10 }""", NameField, ExpenseErrorCodes.NameRequired },
        { """{ "name": "", "amount": 10 }""", NameField, ExpenseErrorCodes.NameRequired },
        { """{ "name": "   ", "amount": 10 }""", NameField, ExpenseErrorCodes.NameRequired },
        { $$"""{ "name": "{{new string('n', 101)}}", "amount": 10 }""", NameField, ExpenseErrorCodes.NameTooLong },
        { """{ "name": "Mulch\nand fuel", "amount": 10 }""", NameField, ExpenseErrorCodes.NameOneLine },
        { """{ "name": "Mulch" }""", AmountField, ExpenseErrorCodes.AmountOutOfRange },
        { """{ "name": "Mulch", "amount": null }""", AmountField, ExpenseErrorCodes.AmountOutOfRange },
        { """{ "name": "Mulch", "amount": 0 }""", AmountField, ExpenseErrorCodes.AmountOutOfRange },
        { """{ "name": "Mulch", "amount": 0.00 }""", AmountField, ExpenseErrorCodes.AmountOutOfRange },
        { """{ "name": "Mulch", "amount": -1.00 }""", AmountField, ExpenseErrorCodes.AmountOutOfRange },
        { """{ "name": "Mulch", "amount": 1000000.00 }""", AmountField, ExpenseErrorCodes.AmountOutOfRange },
        { """{ "name": "Mulch", "amount": 1.005 }""", AmountField, ExpenseErrorCodes.AmountOutOfRange },
    };

    [Theory]
    [MemberData(nameof(BrokenExpenses))]
    public async Task A_broken_Expense_field_returns_400_with_its_code_on_its_field_and_saves_nothing(string body, string field, string code)
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var created = await CreateJobWithVisitsAsync(client, provider, Visit(Day(1), "09:00:00", "10:00:00", "Spread mulch"));
        var jobId = created.GetProperty("id").GetGuid();

        using var response = await SendRawAsync(client, provider, ExpensesUrl(jobId), body);

        Assert.Equal([(field, code)], await AssertValidationFailedAsync(response));
        await AssertNoExpensesAsync(client, provider, jobId, version: 0);
    }

    [Fact]
    public async Task An_empty_Expense_body_returns_both_errors_at_once_name_first()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var jobId = await NewJobIdAsync(client, provider);

        using var response = await SendAsync(client, provider, HttpMethod.Post, ExpensesUrl(jobId), new { });

        Assert.Equal(
            [(NameField, ExpenseErrorCodes.NameRequired), (AmountField, ExpenseErrorCodes.AmountOutOfRange)],
            await AssertValidationFailedAsync(response));
        await AssertNoExpensesAsync(client, provider, jobId, version: 0);
    }

    [Fact]
    public async Task An_Expense_amount_sent_as_text_makes_the_body_unreadable_and_saves_nothing()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var jobId = await NewJobIdAsync(client, provider);

        using var response = await SendRawAsync(client, provider, ExpensesUrl(jobId), """{ "name": "Mulch", "amount": "12.40" }""");

        await AssertUnreadableBodyAsync(response);
        await AssertNoExpensesAsync(client, provider, jobId, version: 0);
    }

    [Fact]
    public async Task The_20th_Expense_is_saved_and_the_21st_is_too_many_on_expenses()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var jobId = await NewJobIdAsync(client, provider);
        for (var count = 1; count <= 20; count++)
        {
            await AddExpenseAsync(client, provider, jobId, $"Expense {count}", 1m);
        }

        using var response = await SendAsync(client, provider, HttpMethod.Post, ExpensesUrl(jobId), new { name = "Expense 21", amount = 1m });

        Assert.Equal([("expenses", ExpenseErrorCodes.TooMany)], await AssertValidationFailedAsync(response));
        var job = await GetJobAsync(client, provider, jobId);
        Assert.Equal(20, ExpensesOf(job).Length);
        Assert.Equal(20m, job.GetProperty("expensesTotal").GetDecimal());
        Assert.Equal(20, job.GetProperty("version").GetInt32());
    }

    // Two adds at 19 with the timing fixed: the other device's add runs after this one has loaded the Job and just before
    // its save, so both saw 19 Expenses and version 19 (decision A: the Job's version holds the limit).
    [Fact]
    public async Task Two_adds_at_19_Expenses_save_only_one_and_the_other_returns_409()
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        var races = new JobRaces();
        using var factory = await RacingFactoryAsync(clock, races);
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var jobId = (await CreateJobWithVisitsAsync(client, provider, Visit(DayIn(clock, 1), "09:00:00", "10:00:00", "Spread mulch"))).GetProperty("id").GetGuid();
        for (var count = 1; count <= 19; count++)
        {
            await AddExpenseAsync(client, provider, jobId, $"Expense {count}", 1m);
        }

        races.BeforeSave = () => AddExpenseAsync(client, provider, jobId, "Other device", 2m);

        using var response = await SendAsync(client, provider, HttpMethod.Post, ExpensesUrl(jobId), new { name = "This device", amount = 3m });

        await AssertChangedElsewhereAsync(response);
        var job = await GetJobAsync(client, provider, jobId);
        var names = ExpensesOf(job).Select(expense => expense.GetProperty("name").GetString()).ToArray();
        Assert.Equal(20, names.Length);
        Assert.Equal("Other device", names[^1]);
        Assert.DoesNotContain("This device", names);
        Assert.Equal(20, job.GetProperty("version").GetInt32());
        Assert.Equal(20, await CountExpensesAsync(factory, jobId));
    }

    [Fact]
    public async Task An_edit_opened_before_an_Expense_was_added_on_another_device_returns_409()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var jobId = await NewJobIdAsync(client, provider);
        await AddExpenseAsync(client, provider, jobId, "Mulch", 30m);

        // This screen still holds version 0: the Expense raised the Job's version to 1 (the cost of decision A).
        using var response = await SendAsync(client, provider, HttpMethod.Put, JobUrl(jobId), new { description = "Spread more mulch", version = 0 });

        await AssertChangedElsewhereAsync(response);
        var job = await GetJobAsync(client, provider, jobId);
        Assert.Equal("Fix kitchen sink", job.GetProperty("description").GetString());
        Assert.Single(ExpensesOf(job));
    }

    // The Job screen (6.1-T2) does not read the Job again after an add: it raises the version it shows by 1 and sends that
    // with the next edit, cancel or move to Active, so an add must raise the Job's version by exactly 1.
    [Fact]
    public async Task An_edit_sent_with_the_Job_version_plus_1_after_an_Expense_was_added_returns_200()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var jobId = await NewJobIdAsync(client, provider);
        var versionBefore = (await GetJobAsync(client, provider, jobId)).GetProperty("version").GetInt32();
        await AddExpenseAsync(client, provider, jobId, "Mulch", 30m);

        using var response = await SendAsync(client, provider, HttpMethod.Put, JobUrl(jobId), new { description = "Spread more mulch", version = versionBefore + 1 });

        var edited = await AssertOkNoStoreAsync(response);
        Assert.Equal("Spread more mulch", edited.GetProperty("description").GetString());
        var job = await GetJobAsync(client, provider, jobId);
        Assert.Single(ExpensesOf(job));
        Assert.Equal(versionBefore + 2, job.GetProperty("version").GetInt32());
    }

    // The Invoice create checks the Job's version it read, without raising it; an Expense added before it changes nothing.
    [Fact]
    public async Task An_Invoice_is_created_after_an_Expense_was_added_and_the_Job_keeps_the_version_the_add_gave_it()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var jobId = await NewJobIdAsync(client, provider);
        var versionBefore = (await GetJobAsync(client, provider, jobId)).GetProperty("version").GetInt32();
        await AddExpenseAsync(client, provider, jobId, "Mulch", 30m);

        using var created = await SendAsync(client, provider, HttpMethod.Post, InvoicesOf(jobId), new { items = new[] { EstimateItem("Labor", 80m, "Service", false, 1) } });

        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        var invoiceId = (await ReadJsonAsync(created)).GetProperty("id").GetGuid();
        var job = await GetJobAsync(client, provider, jobId);
        Assert.Equal(invoiceId, job.GetProperty("invoice").GetProperty("id").GetGuid());
        Assert.Single(ExpensesOf(job));
        Assert.Equal(versionBefore + 1, job.GetProperty("version").GetInt32());
    }

    [Theory]
    [InlineData("Completed")]
    [InlineData("Canceled")]
    public async Task An_Expense_is_added_to_a_Completed_or_a_Canceled_Job_and_the_status_stays(string status)
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var created = await CreateJobWithVisitsAsync(client, provider, Visit(Day(1), "09:00:00", "10:00:00", "Spread mulch"));
        var jobId = created.GetProperty("id").GetGuid();
        var locked = await LockJobAsync(client, provider, created, status);

        using var added = await SendAsync(client, provider, HttpMethod.Post, ExpensesUrl(jobId), new { name = "Fuel", amount = 12.40m });

        Assert.Equal(HttpStatusCode.Created, added.StatusCode);
        var job = await GetJobAsync(client, provider, jobId);
        Assert.Equal(status, job.GetProperty("status").GetString());
        Assert.Equal("Fuel", Assert.Single(ExpensesOf(job)).GetProperty("name").GetString());
        Assert.Equal(locked.GetProperty("version").GetInt32() + 1, job.GetProperty("version").GetInt32());
    }

    [Fact]
    public async Task An_Expense_for_an_unknown_Job_returns_404()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);

        using var response = await SendAsync(client, provider, HttpMethod.Post, ExpensesUrl(Guid.NewGuid()), new { name = "Mulch", amount = 30m });

        await AssertNotFoundProblemAsync(response);
    }

    [Fact]
    public async Task An_Expense_for_another_Providers_Job_returns_the_same_404_and_saves_nothing()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var owner = await SignUpAsync(client);
        var other = await SignUpAsync(client);
        var jobId = await NewJobIdAsync(client, owner);
        using var unknown = await SendAsync(client, other, HttpMethod.Post, ExpensesUrl(Guid.NewGuid()), new { name = "Mulch", amount = 30m });
        var unknownBody = await AssertNotFoundProblemAsync(unknown);

        using var response = await SendAsync(client, other, HttpMethod.Post, ExpensesUrl(jobId), new { name = "Mulch", amount = 30m });

        Assert.Equal(unknownBody, await AssertNotFoundProblemAsync(response));
        await AssertNoExpensesAsync(client, owner, jobId, version: 0);
        Assert.Equal(0, await CountExpensesAsync(factory, jobId));
    }

    [Fact]
    public async Task Adding_an_Expense_without_a_token_returns_401()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();

        using var response = await client.PostAsJsonAsync(ExpensesUrl(Guid.NewGuid()), new { name = "Mulch", amount = 30m });

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        Assert.Equal(ErrorCodes.Unauthorized, (await ReadJsonAsync(response)).GetProperty("code").GetString());
    }

    [Fact]
    public async Task Deleting_a_Job_with_Expenses_deletes_them_too()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var jobId = await NewJobIdAsync(client, provider);
        await AddExpenseAsync(client, provider, jobId, "Mulch", 30m);

        using var deleted = await SendAsync(client, provider, HttpMethod.Delete, JobUrl(jobId));

        Assert.Equal(HttpStatusCode.NoContent, deleted.StatusCode);
        Assert.Equal(0, await CountExpensesAsync(factory, jobId));
    }

    // The Customer's page of the Estimate and the Invoice never carry an Expense (Story 6.1). There is no Customer page of an
    // Invoice yet, so the Provider's Invoice read stands in for it (decision E).
    [Fact]
    public async Task The_public_Estimate_and_the_Invoice_answers_have_no_expense_field()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var (jobId, _, token) = await LinkedEstimateAsync(client, provider, UntaxedEstimateBody());
        await AddExpenseAsync(client, provider, jobId, "Secret mulch", 31.17m);

        using (var page = await client.GetAsync(PublicUrl(token)))
        {
            Assert.Equal(HttpStatusCode.OK, page.StatusCode);
            AssertNoExpense(await page.Content.ReadAsStringAsync());
        }

        using (var approved = await AnswerFromLinkAsync(client, token, ApproveRoute, version: 0))
        {
            Assert.Equal(HttpStatusCode.OK, approved.StatusCode);
            AssertNoExpense(await approved.Content.ReadAsStringAsync());
        }

        var invoiceId = (await GetJobAsync(client, provider, jobId)).GetProperty("invoice").GetProperty("id").GetGuid();
        using var invoice = await SendAsync(client, provider, HttpMethod.Get, $"/api/invoices/{invoiceId}");
        Assert.Equal(HttpStatusCode.OK, invoice.StatusCode);
        AssertNoExpense(await invoice.Content.ReadAsStringAsync());
    }

    private static string ExpensesUrl(Guid jobId) => $"{JobsUrl}/{jobId}/expenses";

    private static JsonElement[] ExpensesOf(JsonElement job) => [.. job.GetProperty("expenses").EnumerateArray()];

    private static async Task<Guid> NewJobIdAsync(HttpClient client, SignedUpProvider provider) =>
        (await CreateJobWithVisitsAsync(client, provider, Visit(Day(1), "09:00:00", "10:00:00", "Spread mulch"))).GetProperty("id").GetGuid();

    private static async Task AddExpenseAsync(HttpClient client, SignedUpProvider provider, Guid jobId, string name, decimal amount)
    {
        using var added = await SendAsync(client, provider, HttpMethod.Post, ExpensesUrl(jobId), new { name, amount });
        Assert.Equal(HttpStatusCode.Created, added.StatusCode);
    }

    /// <summary>Sends a body exactly as written, so a test can send what an object can't (a missing field, a number as text).</summary>
    private static async Task<HttpResponseMessage> SendRawAsync(HttpClient client, SignedUpProvider provider, string path, string json)
    {
        using var request = new HttpRequestMessage(HttpMethod.Post, path)
        {
            Content = new StringContent(json, System.Text.Encoding.UTF8, "application/json"),
        };
        request.Headers.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", provider.AccessToken);
        return await client.SendAsync(request);
    }

    /// <summary>Checks that the Job has no Expense and is still at <paramref name="version"/>: a refused add saved nothing.</summary>
    private static async Task AssertNoExpensesAsync(HttpClient client, SignedUpProvider provider, Guid jobId, int version)
    {
        var job = await GetJobAsync(client, provider, jobId);
        Assert.Empty(ExpensesOf(job));
        Assert.Equal(version, job.GetProperty("version").GetInt32());
    }

    /// <summary>Checks a JSON answer for an Expense: no property named like one, and not the Expense's name or amount.</summary>
    private static void AssertNoExpense(string body)
    {
        Assert.DoesNotContain("expense", body, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain("Secret mulch", body, StringComparison.Ordinal);
        Assert.DoesNotContain("31.17", body, StringComparison.Ordinal);
    }

    /// <summary>The Job's Expenses in the database, read past the API and the isolation filter.</summary>
    private static async Task<int> CountExpensesAsync(ApiFactory factory, Guid jobId)
    {
        await using var scope = factory.Services.CreateAsyncScope();
        var dbContext = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        return await dbContext.Database
            .SqlQuery<int>($"SELECT COUNT(*) AS [Value] FROM Expenses WHERE JobId = {jobId}")
            .SingleAsync();
    }
}