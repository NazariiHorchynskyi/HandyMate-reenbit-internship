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
/// page or in an Invoice. <c>PUT</c> and <c>DELETE /api/jobs/{jobId}/expenses/{expenseId}</c> (Story 6.2, Design Note 6.2-T1):
/// the answers, the Expense's and the Job's versions, the codes, the check order, the races, any Job status and isolation.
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
        Assert.Equal(["amount", "id", "name", "version"], PropertyNames(expense));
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
        Assert.All(ExpensesOf(job), expense => Assert.Equal(["amount", "id", "name", "version"], PropertyNames(expense)));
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

    [Fact]
    public async Task Edit_returns_200_with_the_Expense_at_its_next_version_keeps_the_order_and_raises_the_Job_version_by_1()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var jobId = await NewJobIdAsync(client, provider);
        var mulch = await AddExpenseAsync(client, provider, jobId, "Mulch", 30m);
        var fuel = await AddExpenseAsync(client, provider, jobId, "Fuel", 12.40m);
        var bags = await AddExpenseAsync(client, provider, jobId, "Bags", 5m);

        using var edited = await SendAsync(client, provider, HttpMethod.Put, ExpenseUrl(jobId, mulch), new { name = "  Red  mulch ", amount = 80.25m, version = 0 });

        Assert.Equal(HttpStatusCode.OK, edited.StatusCode);
        Assert.True(edited.Headers.CacheControl?.NoStore);
        var expense = await ReadJsonAsync(edited);
        Assert.Equal(["amount", "id", "name", "version"], PropertyNames(expense));
        Assert.Equal((mulch, "Red  mulch", 80.25m, 1), ExpenseSummary(expense));

        var job = await GetJobAsync(client, provider, jobId);
        Assert.Equal(
            [(mulch, "Red  mulch", 80.25m, 1), (fuel, "Fuel", 12.40m, 0), (bags, "Bags", 5m, 0)],
            ExpensesOf(job).Select(ExpenseSummary));
        Assert.Equal(expense.ToString(), ExpensesOf(job)[0].ToString());
        Assert.Equal(97.65m, job.GetProperty("expensesTotal").GetDecimal());
        Assert.Equal(4, job.GetProperty("version").GetInt32());
    }

    [Fact]
    public async Task Edit_rounds_the_amount_to_2_decimal_places_as_add_does()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var jobId = await NewJobIdAsync(client, provider);
        var expenseId = await AddExpenseAsync(client, provider, jobId, "Mulch", 30m);

        using var edited = await SendRawAsync(
            client, provider, ExpenseUrl(jobId, expenseId), """{ "name": "Mulch", "amount": 80.250, "version": 0 }""", HttpMethod.Put);

        Assert.Equal(HttpStatusCode.OK, edited.StatusCode);
        Assert.Equal("80.25", (await ReadJsonAsync(edited)).GetProperty("amount").GetRawText());
        Assert.Equal("80.25", ExpensesOf(await GetJobAsync(client, provider, jobId))[0].GetProperty("amount").GetRawText());
    }

    [Fact]
    public async Task Edit_with_the_returned_version_works_again_and_an_older_version_returns_409_and_changes_nothing()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var jobId = await NewJobIdAsync(client, provider);
        var expenseId = await AddExpenseAsync(client, provider, jobId, "Mulch", 30m);
        var url = ExpenseUrl(jobId, expenseId);

        using (var first = await SendAsync(client, provider, HttpMethod.Put, url, new { name = "Red mulch", amount = 35m, version = 0 }))
        {
            Assert.Equal(HttpStatusCode.OK, first.StatusCode);
        }

        using var stale = await SendAsync(client, provider, HttpMethod.Put, url, new { name = "Black mulch", amount = 40m, version = 0 });

        await AssertChangedElsewhereAsync(stale);
        Assert.True(stale.Headers.CacheControl?.NoStore);
        var job = await GetJobAsync(client, provider, jobId);
        Assert.Equal([(expenseId, "Red mulch", 35m, 1)], ExpensesOf(job).Select(ExpenseSummary));
        Assert.Equal(2, job.GetProperty("version").GetInt32());

        using var current = await SendAsync(client, provider, HttpMethod.Put, url, new { name = "Black mulch", amount = 40m, version = 1 });
        Assert.Equal(HttpStatusCode.OK, current.StatusCode);
        Assert.Equal(2, (await ReadJsonAsync(current)).GetProperty("version").GetInt32());
        Assert.Equal(3, (await GetJobAsync(client, provider, jobId)).GetProperty("version").GetInt32());
    }

    [Fact]
    public async Task Edit_compares_only_the_Expenses_version_so_another_Expense_added_meanwhile_does_not_make_it_stale()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var jobId = await NewJobIdAsync(client, provider);
        var expenseId = await AddExpenseAsync(client, provider, jobId, "Mulch", 30m);
        await AddExpenseAsync(client, provider, jobId, "Fuel", 12.40m);

        using var edited = await SendAsync(client, provider, HttpMethod.Put, ExpenseUrl(jobId, expenseId), new { name = "Red mulch", amount = 35m, version = 0 });

        Assert.Equal(HttpStatusCode.OK, edited.StatusCode);
        Assert.Equal(3, (await GetJobAsync(client, provider, jobId)).GetProperty("version").GetInt32());
    }

    public static TheoryData<string, string, string> BrokenEdits()
    {
        var edits = new TheoryData<string, string, string>();
        foreach (var row in BrokenExpenses)
        {
            var (body, field, code) = ((string)row[0], (string)row[1], (string)row[2]);
            edits.Add(string.Concat("""{ "version": 0, """, body.AsSpan(2)), field, code);
        }

        return edits;
    }

    [Theory]
    [MemberData(nameof(BrokenEdits))]
    public async Task A_broken_edit_field_returns_400_with_its_code_on_its_field_and_saves_nothing(string body, string field, string code)
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var jobId = await NewJobIdAsync(client, provider);
        var expenseId = await AddExpenseAsync(client, provider, jobId, "Mulch", 30m);

        using var response = await SendRawAsync(client, provider, ExpenseUrl(jobId, expenseId), body, HttpMethod.Put);

        Assert.Equal([(field, code)], await AssertValidationFailedAsync(response));
        await AssertExpensesUnchangedAsync(client, provider, jobId, [(expenseId, "Mulch", 30m, 0)], jobVersion: 1);
    }

    [Fact]
    public async Task An_edit_without_name_and_amount_returns_both_errors_at_once_name_first_before_it_looks_for_the_Job()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);

        using var response = await SendAsync(client, provider, HttpMethod.Put, ExpenseUrl(Guid.NewGuid(), Guid.NewGuid()), new { version = 0 });

        Assert.Equal(
            [(NameField, ExpenseErrorCodes.NameRequired), (AmountField, ExpenseErrorCodes.AmountOutOfRange)],
            await AssertValidationFailedAsync(response));
    }

    [Theory]
    [InlineData("""{ "name": "Red mulch", "amount": 35 }""")]
    [InlineData("""{ "name": "Red mulch", "amount": 35, "version": "0" }""")]
    [InlineData("""{ "name": "Red mulch", "amount": "35", "version": 0 }""")]
    public async Task An_edit_without_a_version_or_with_a_number_as_text_is_unreadable_and_saves_nothing(string body)
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var jobId = await NewJobIdAsync(client, provider);
        var expenseId = await AddExpenseAsync(client, provider, jobId, "Mulch", 30m);

        using var response = await SendRawAsync(client, provider, ExpenseUrl(jobId, expenseId), body, HttpMethod.Put);

        await AssertUnreadableBodyAsync(response);
        await AssertExpensesUnchangedAsync(client, provider, jobId, [(expenseId, "Mulch", 30m, 0)], jobVersion: 1);
    }

    [Fact]
    public async Task Edit_returns_the_same_404_for_a_missing_Job_another_Jobs_Expense_an_unknown_and_a_deleted_Expense()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var jobId = await NewJobIdAsync(client, provider);
        var otherJobId = await NewJobIdAsync(client, provider);
        var kept = await AddExpenseAsync(client, provider, jobId, "Mulch", 30m);
        var deleted = await AddExpenseAsync(client, provider, jobId, "Fuel", 12.40m);
        var otherJobs = await AddExpenseAsync(client, provider, otherJobId, "Bags", 5m);
        await DeleteExpenseAsync(client, provider, jobId, deleted);

        // An older version too: not found is answered first.
        var body = new { name = "Red mulch", amount = 35m, version = 5 };
        using var missingJob = await SendAsync(client, provider, HttpMethod.Put, ExpenseUrl(Guid.NewGuid(), kept), body);
        var missingBody = await AssertNotFoundProblemAsync(missingJob);

        using var otherJobsExpense = await SendAsync(client, provider, HttpMethod.Put, ExpenseUrl(jobId, otherJobs), body);
        Assert.Equal(missingBody, await AssertNotFoundProblemAsync(otherJobsExpense));

        using var unknownExpense = await SendAsync(client, provider, HttpMethod.Put, ExpenseUrl(jobId, Guid.NewGuid()), body);
        Assert.Equal(missingBody, await AssertNotFoundProblemAsync(unknownExpense));

        using var deletedExpense = await SendAsync(client, provider, HttpMethod.Put, ExpenseUrl(jobId, deleted), body);
        Assert.Equal(missingBody, await AssertNotFoundProblemAsync(deletedExpense));

        await AssertExpensesUnchangedAsync(client, provider, jobId, [(kept, "Mulch", 30m, 0)], jobVersion: 3);
        await AssertExpensesUnchangedAsync(client, provider, otherJobId, [(otherJobs, "Bags", 5m, 0)], jobVersion: 1);
    }

    // The other device's save runs after this edit has loaded the Job and checked the Expense's version, just before its
    // save: the Job's version (decision B) or the Expense's own version stops the second save.
    [Theory]
    [InlineData("add")]
    [InlineData("edit")]
    [InlineData("delete")]
    public async Task An_edit_that_loses_the_race_to_another_device_returns_409_and_saves_nothing(string change)
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        var races = new JobRaces();
        using var factory = await RacingFactoryAsync(clock, races);
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var jobId = (await CreateJobWithVisitsAsync(client, provider, Visit(DayIn(clock, 1), "09:00:00", "10:00:00", "Spread mulch"))).GetProperty("id").GetGuid();
        var expenseId = await AddExpenseAsync(client, provider, jobId, "Mulch", 30m);
        races.BeforeSave = change switch
        {
            "add" => () => AddExpenseAsync(client, provider, jobId, "Fuel", 12.40m),
            "edit" => () => EditExpenseAsync(client, provider, jobId, expenseId, "Other device", 0),
            _ => () => DeleteExpenseAsync(client, provider, jobId, expenseId),
        };

        using var response = await SendAsync(client, provider, HttpMethod.Put, ExpenseUrl(jobId, expenseId), new { name = "This device", amount = 35m, version = 0 });

        await AssertChangedElsewhereAsync(response);
        var job = await GetJobAsync(client, provider, jobId);
        var names = ExpensesOf(job).Select(expense => expense.GetProperty("name").GetString()).ToArray();
        Assert.DoesNotContain("This device", names);
        Assert.Equal(2, job.GetProperty("version").GetInt32());
        Assert.Equal(
            change switch
            {
                "add" => ["Mulch", "Fuel"],
                "edit" => ["Other device"],
                _ => [],
            },
            names);
    }

    [Fact]
    public async Task A_Job_edit_opened_before_an_Expense_was_edited_or_deleted_on_another_device_returns_409()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var jobId = await NewJobIdAsync(client, provider);
        var expenseId = await AddExpenseAsync(client, provider, jobId, "Mulch", 30m);

        // This screen holds version 1; the Expense edit raised the Job's version to 2 (decision B), the delete to 3 (decision C).
        await EditExpenseAsync(client, provider, jobId, expenseId, "Red mulch", 0);
        using (var afterEdit = await SendAsync(client, provider, HttpMethod.Put, JobUrl(jobId), new { description = "Spread more mulch", version = 1 }))
        {
            await AssertChangedElsewhereAsync(afterEdit);
        }

        await DeleteExpenseAsync(client, provider, jobId, expenseId, version: 1);
        using var afterDelete = await SendAsync(client, provider, HttpMethod.Put, JobUrl(jobId), new { description = "Spread more mulch", version = 2 });

        await AssertChangedElsewhereAsync(afterDelete);
        var job = await GetJobAsync(client, provider, jobId);
        Assert.Equal("Fix kitchen sink", job.GetProperty("description").GetString());
        Assert.Equal(3, job.GetProperty("version").GetInt32());
    }

    [Theory]
    [InlineData("Completed")]
    [InlineData("Canceled")]
    public async Task An_Expense_of_a_Completed_or_a_Canceled_Job_is_edited_and_deleted_and_the_status_stays(string status)
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var created = await CreateJobWithVisitsAsync(client, provider, Visit(Day(1), "09:00:00", "10:00:00", "Spread mulch"));
        var jobId = created.GetProperty("id").GetGuid();
        var locked = await LockJobAsync(client, provider, created, status);
        var edited = await AddExpenseAsync(client, provider, jobId, "Mulch", 30m);
        var deleted = await AddExpenseAsync(client, provider, jobId, "Fuel", 12.40m);

        using (var edit = await SendAsync(client, provider, HttpMethod.Put, ExpenseUrl(jobId, edited), new { name = "Red mulch", amount = 35m, version = 0 }))
        {
            Assert.Equal(HttpStatusCode.OK, edit.StatusCode);
        }

        using (var delete = await SendAsync(client, provider, HttpMethod.Delete, ExpenseDeleteUrl(jobId, deleted)))
        {
            Assert.Equal(HttpStatusCode.NoContent, delete.StatusCode);
        }

        var job = await GetJobAsync(client, provider, jobId);
        Assert.Equal(status, job.GetProperty("status").GetString());
        Assert.Equal([(edited, "Red mulch", 35m, 1)], ExpensesOf(job).Select(ExpenseSummary));
        Assert.Equal(locked.GetProperty("version").GetInt32() + 4, job.GetProperty("version").GetInt32());
    }

    [Fact]
    public async Task Edit_with_the_same_name_and_amount_returns_200_at_the_same_version_and_changes_nothing()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var jobId = await NewJobIdAsync(client, provider);
        var expenseId = await AddExpenseAsync(client, provider, jobId, "Mulch", 30m);

        using var edited = await SendRawAsync(
            client, provider, ExpenseUrl(jobId, expenseId), """{ "name": "  Mulch ", "amount": 30.000, "version": 0 }""", HttpMethod.Put);

        Assert.Equal(HttpStatusCode.OK, edited.StatusCode);
        Assert.Equal((expenseId, "Mulch", 30m, 0), ExpenseSummary(await ReadJsonAsync(edited)));
        await AssertExpensesUnchangedAsync(client, provider, jobId, [(expenseId, "Mulch", 30m, 0)], jobVersion: 1);
    }

    [Fact]
    public async Task An_edit_with_a_negative_version_returns_400_without_field_errors_and_saves_nothing()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var jobId = await NewJobIdAsync(client, provider);
        var expenseId = await AddExpenseAsync(client, provider, jobId, "Mulch", 30m);

        using var response = await SendAsync(
            client, provider, HttpMethod.Put, ExpenseUrl(jobId, expenseId), new { name = "Red mulch", amount = 35m, version = -1 });
        using var unknownJob = await SendAsync(
            client, provider, HttpMethod.Put, ExpenseUrl(Guid.NewGuid(), Guid.NewGuid()), new { name = "Red mulch", amount = 35m, version = -1 });

        await AssertUnreadableBodyAsync(response);
        await AssertUnreadableBodyAsync(unknownJob);
        await AssertExpensesUnchangedAsync(client, provider, jobId, [(expenseId, "Mulch", 30m, 0)], jobVersion: 1);
    }

    [Fact]
    public async Task Delete_with_an_older_or_a_newer_version_returns_409_and_deletes_nothing()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var jobId = await NewJobIdAsync(client, provider);
        var expenseId = await AddExpenseAsync(client, provider, jobId, "Mulch", 30m);
        await EditExpenseAsync(client, provider, jobId, expenseId, "Red mulch", 0);

        using var older = await SendAsync(client, provider, HttpMethod.Delete, ExpenseDeleteUrl(jobId, expenseId, version: 0));
        using var newer = await SendAsync(client, provider, HttpMethod.Delete, ExpenseDeleteUrl(jobId, expenseId, version: 2));

        await AssertChangedElsewhereAsync(older);
        Assert.True(older.Headers.CacheControl?.NoStore);
        await AssertChangedElsewhereAsync(newer);
        await AssertExpensesUnchangedAsync(client, provider, jobId, [(expenseId, "Red mulch", 1m, 1)], jobVersion: 2);
        Assert.Equal(1, await CountExpensesAsync(factory, jobId));
    }

    [Fact]
    public async Task An_Expense_edited_on_another_device_after_the_read_is_not_deleted_until_it_is_read_again()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var jobId = await NewJobIdAsync(client, provider);
        var expenseId = await AddExpenseAsync(client, provider, jobId, "Mulch", 30m);
        var readVersion = ExpensesOf(await GetJobAsync(client, provider, jobId))[0].GetProperty("version").GetInt32();
        await EditExpenseAsync(client, provider, jobId, expenseId, "Other device", readVersion);

        using var stale = await SendAsync(client, provider, HttpMethod.Delete, ExpenseDeleteUrl(jobId, expenseId, readVersion));

        await AssertChangedElsewhereAsync(stale);
        Assert.Equal(1, await CountExpensesAsync(factory, jobId));
        var current = ExpensesOf(await GetJobAsync(client, provider, jobId))[0].GetProperty("version").GetInt32();
        await DeleteExpenseAsync(client, provider, jobId, expenseId, current);
        Assert.Equal(0, await CountExpensesAsync(factory, jobId));
    }

    [Theory]
    [InlineData("")]
    [InlineData("?version=")]
    [InlineData("?version=abc")]
    [InlineData("?version=1.5")]
    [InlineData("?version=-1")]
    [InlineData("?version=2147483648")]
    public async Task Delete_without_a_valid_version_returns_400_without_field_errors_before_it_looks_for_the_Job(string query)
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var jobId = await NewJobIdAsync(client, provider);
        var expenseId = await AddExpenseAsync(client, provider, jobId, "Mulch", 30m);

        using var response = await SendAsync(client, provider, HttpMethod.Delete, ExpenseUrl(jobId, expenseId) + query);
        using var unknownJob = await SendAsync(client, provider, HttpMethod.Delete, ExpenseUrl(Guid.NewGuid(), Guid.NewGuid()) + query);

        await AssertUnreadableBodyAsync(response);
        await AssertUnreadableBodyAsync(unknownJob);
        await AssertExpensesUnchangedAsync(client, provider, jobId, [(expenseId, "Mulch", 30m, 0)], jobVersion: 1);
    }

    [Fact]
    public async Task Delete_returns_204_the_read_no_longer_lists_it_the_total_drops_and_the_Job_version_is_raised_by_1()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var jobId = await NewJobIdAsync(client, provider);
        var mulch = await AddExpenseAsync(client, provider, jobId, "Mulch", 30m);
        var fuel = await AddExpenseAsync(client, provider, jobId, "Fuel", 12.40m);
        var bags = await AddExpenseAsync(client, provider, jobId, "Bags", 5m);

        using var deleted = await SendAsync(client, provider, HttpMethod.Delete, ExpenseDeleteUrl(jobId, fuel));

        Assert.Equal(HttpStatusCode.NoContent, deleted.StatusCode);
        Assert.True(deleted.Headers.CacheControl?.NoStore);
        Assert.Equal(string.Empty, await deleted.Content.ReadAsStringAsync());
        var job = await GetJobAsync(client, provider, jobId);
        Assert.Equal([(mulch, "Mulch", 30m, 0), (bags, "Bags", 5m, 0)], ExpensesOf(job).Select(ExpenseSummary));
        Assert.Equal(35m, job.GetProperty("expensesTotal").GetDecimal());
        Assert.True(job.GetProperty("hasExpenses").GetBoolean());
        Assert.Equal(4, job.GetProperty("version").GetInt32());
        Assert.Equal(2, await CountExpensesAsync(factory, jobId));
    }

    [Fact]
    public async Task Delete_of_the_only_Expense_returns_204_and_the_Job_has_no_expenses()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var jobId = await NewJobIdAsync(client, provider);
        var expenseId = await AddExpenseAsync(client, provider, jobId, "Mulch", 30m);

        using var deleted = await SendAsync(client, provider, HttpMethod.Delete, ExpenseDeleteUrl(jobId, expenseId));

        Assert.Equal(HttpStatusCode.NoContent, deleted.StatusCode);
        await AssertNoExpensesAsync(client, provider, jobId, version: 2);
        var job = await GetJobAsync(client, provider, jobId);
        Assert.Equal(0m, job.GetProperty("expensesTotal").GetDecimal());
        Assert.False(job.GetProperty("hasExpenses").GetBoolean());
        Assert.Equal(0, await CountExpensesAsync(factory, jobId));
    }

    [Fact]
    public async Task Delete_returns_the_same_404_for_a_missing_Job_another_Jobs_Expense_and_an_Expense_already_deleted()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var jobId = await NewJobIdAsync(client, provider);
        var otherJobId = await NewJobIdAsync(client, provider);
        var kept = await AddExpenseAsync(client, provider, jobId, "Mulch", 30m);
        var deleted = await AddExpenseAsync(client, provider, jobId, "Fuel", 12.40m);
        var otherJobs = await AddExpenseAsync(client, provider, otherJobId, "Bags", 5m);

        using var missingJob = await SendAsync(client, provider, HttpMethod.Delete, ExpenseDeleteUrl(Guid.NewGuid(), kept));
        var missingBody = await AssertNotFoundProblemAsync(missingJob);

        using var otherJobsExpense = await SendAsync(client, provider, HttpMethod.Delete, ExpenseDeleteUrl(jobId, otherJobs));
        Assert.Equal(missingBody, await AssertNotFoundProblemAsync(otherJobsExpense));

        using var unknownExpense = await SendAsync(client, provider, HttpMethod.Delete, ExpenseDeleteUrl(jobId, Guid.NewGuid()));
        Assert.Equal(missingBody, await AssertNotFoundProblemAsync(unknownExpense));

        await DeleteExpenseAsync(client, provider, jobId, deleted);
        using var deletedAgain = await SendAsync(client, provider, HttpMethod.Delete, ExpenseDeleteUrl(jobId, deleted));
        Assert.Equal(missingBody, await AssertNotFoundProblemAsync(deletedAgain));

        await AssertExpensesUnchangedAsync(client, provider, jobId, [(kept, "Mulch", 30m, 0)], jobVersion: 3);
        await AssertExpensesUnchangedAsync(client, provider, otherJobId, [(otherJobs, "Bags", 5m, 0)], jobVersion: 1);
    }

    // The other device's save runs after this delete has loaded the Job, just before its save.
    [Theory]
    [InlineData("add")]
    [InlineData("edit")]
    [InlineData("delete")]
    public async Task A_delete_that_loses_the_race_to_another_device_returns_409_and_deletes_nothing_more(string change)
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        var races = new JobRaces();
        using var factory = await RacingFactoryAsync(clock, races);
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var jobId = (await CreateJobWithVisitsAsync(client, provider, Visit(DayIn(clock, 1), "09:00:00", "10:00:00", "Spread mulch"))).GetProperty("id").GetGuid();
        var expenseId = await AddExpenseAsync(client, provider, jobId, "Mulch", 30m);
        races.BeforeSave = change switch
        {
            "add" => () => AddExpenseAsync(client, provider, jobId, "Fuel", 12.40m),
            "edit" => () => EditExpenseAsync(client, provider, jobId, expenseId, "Other device", 0),
            _ => () => DeleteExpenseAsync(client, provider, jobId, expenseId),
        };

        using var response = await SendAsync(client, provider, HttpMethod.Delete, ExpenseDeleteUrl(jobId, expenseId));

        await AssertChangedElsewhereAsync(response);
        var job = await GetJobAsync(client, provider, jobId);
        Assert.Equal(2, job.GetProperty("version").GetInt32());
        Assert.Equal(
            change switch
            {
                "add" => ["Mulch", "Fuel"],
                "edit" => ["Other device"],
                _ => [],
            },
            ExpensesOf(job).Select(expense => expense.GetProperty("name").GetString()));
    }

    [Fact]
    public async Task Another_Providers_Job_returns_the_same_404_as_a_missing_one_on_edit_and_delete_and_nothing_changes()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var owner = await SignUpAsync(client);
        var other = await SignUpAsync(client);
        var jobId = await NewJobIdAsync(client, owner);
        var expenseId = await AddExpenseAsync(client, owner, jobId, "Mulch", 30m);
        var body = new { name = "Red mulch", amount = 35m, version = 0 };

        using var missing = await SendAsync(client, other, HttpMethod.Put, ExpenseUrl(Guid.NewGuid(), expenseId), body);
        var missingBody = await AssertNotFoundProblemAsync(missing);

        using var foreignEdit = await SendAsync(client, other, HttpMethod.Put, ExpenseUrl(jobId, expenseId), body);
        Assert.Equal(missingBody, await AssertNotFoundProblemAsync(foreignEdit));

        using var foreignDelete = await SendAsync(client, other, HttpMethod.Delete, ExpenseDeleteUrl(jobId, expenseId));
        Assert.Equal(missingBody, await AssertNotFoundProblemAsync(foreignDelete));

        await AssertExpensesUnchangedAsync(client, owner, jobId, [(expenseId, "Mulch", 30m, 0)], jobVersion: 1);
        Assert.Equal(1, await CountExpensesAsync(factory, jobId));
    }

    [Fact]
    public async Task Editing_or_deleting_an_Expense_without_a_token_returns_401()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var url = ExpenseUrl(Guid.NewGuid(), Guid.NewGuid());

        using var edit = await client.PutAsJsonAsync(url, new { name = "Mulch", amount = 30m, version = 0 });
        using var delete = await client.DeleteAsync(url);

        Assert.Equal(HttpStatusCode.Unauthorized, edit.StatusCode);
        Assert.Equal(ErrorCodes.Unauthorized, (await ReadJsonAsync(edit)).GetProperty("code").GetString());
        Assert.Equal(HttpStatusCode.Unauthorized, delete.StatusCode);
        Assert.Equal(ErrorCodes.Unauthorized, (await ReadJsonAsync(delete)).GetProperty("code").GetString());
    }

    [Fact]
    public async Task Deleting_a_Job_after_an_Expense_edit_deletes_its_Expenses_too()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var jobId = await NewJobIdAsync(client, provider);
        var expenseId = await AddExpenseAsync(client, provider, jobId, "Mulch", 30m);
        await AddExpenseAsync(client, provider, jobId, "Fuel", 12.40m);
        await EditExpenseAsync(client, provider, jobId, expenseId, "Red mulch", 0);

        using var deleted = await SendAsync(client, provider, HttpMethod.Delete, JobUrl(jobId));

        Assert.Equal(HttpStatusCode.NoContent, deleted.StatusCode);
        Assert.Equal(0, await CountExpensesAsync(factory, jobId));
    }

    private static string ExpensesUrl(Guid jobId) => $"{JobsUrl}/{jobId}/expenses";

    private static string ExpenseUrl(Guid jobId, Guid expenseId) => $"{ExpensesUrl(jobId)}/{expenseId}";

    private static string ExpenseDeleteUrl(Guid jobId, Guid expenseId, int version = 0) => $"{ExpenseUrl(jobId, expenseId)}?version={version}";

    private static (Guid Id, string Name, decimal Amount, int Version) ExpenseSummary(JsonElement expense) =>
        (expense.GetProperty("id").GetGuid(),
            expense.GetProperty("name").GetString()!,
            expense.GetProperty("amount").GetDecimal(),
            expense.GetProperty("version").GetInt32());

    private static JsonElement[] ExpensesOf(JsonElement job) => [.. job.GetProperty("expenses").EnumerateArray()];

    private static async Task<Guid> NewJobIdAsync(HttpClient client, SignedUpProvider provider) =>
        (await CreateJobWithVisitsAsync(client, provider, Visit(Day(1), "09:00:00", "10:00:00", "Spread mulch"))).GetProperty("id").GetGuid();

    private static async Task<Guid> AddExpenseAsync(HttpClient client, SignedUpProvider provider, Guid jobId, string name, decimal amount)
    {
        using var added = await SendAsync(client, provider, HttpMethod.Post, ExpensesUrl(jobId), new { name, amount });
        Assert.Equal(HttpStatusCode.Created, added.StatusCode);
        return (await ReadJsonAsync(added)).GetProperty("id").GetGuid();
    }

    private static async Task EditExpenseAsync(HttpClient client, SignedUpProvider provider, Guid jobId, Guid expenseId, string name, int version)
    {
        using var edited = await SendAsync(client, provider, HttpMethod.Put, ExpenseUrl(jobId, expenseId), new { name, amount = 1m, version });
        Assert.Equal(HttpStatusCode.OK, edited.StatusCode);
    }

    private static async Task DeleteExpenseAsync(HttpClient client, SignedUpProvider provider, Guid jobId, Guid expenseId, int version = 0)
    {
        using var deleted = await SendAsync(client, provider, HttpMethod.Delete, ExpenseDeleteUrl(jobId, expenseId, version));
        Assert.Equal(HttpStatusCode.NoContent, deleted.StatusCode);
    }

    /// <summary>Sends a body exactly as written, so a test can send what an object can't (a missing field, a number as text).</summary>
    private static async Task<HttpResponseMessage> SendRawAsync(
        HttpClient client, SignedUpProvider provider, string path, string json, HttpMethod? method = null)
    {
        using var request = new HttpRequestMessage(method ?? HttpMethod.Post, path)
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

    /// <summary>Checks that the Job's Expenses and version are as given: a refused edit or delete saved nothing.</summary>
    private static async Task AssertExpensesUnchangedAsync(
        HttpClient client, SignedUpProvider provider, Guid jobId, (Guid Id, string Name, decimal Amount, int Version)[] expenses, int jobVersion)
    {
        var job = await GetJobAsync(client, provider, jobId);
        Assert.Equal(expenses, ExpensesOf(job).Select(ExpenseSummary));
        Assert.Equal(jobVersion, job.GetProperty("version").GetInt32());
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