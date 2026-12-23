using System.Net;
using System.Text.Json;

using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

using ServiceProvider.Api.Errors;
using ServiceProvider.Api.Tests.TestSupport;
using ServiceProvider.Infrastructure.Persistence;

namespace ServiceProvider.Api.Tests.Controllers;

/// <summary>
/// <c>POST /api/invoices/{id}/link</c> and the link in the Invoice read (Story 5.3, Design Note 5.3-T1, section 2), as the
/// Estimate's (4.6-T1), with the isolation between Providers. The Invoice is made by the Customer's approval. The API runs on a
/// fixed clock; "7 days later" moves the stored link time back, and the statuses no story sets yet are set with SQL.
/// </summary>
public sealed partial class JobsControllerTests
{
    private const string InvoiceLinkPattern = "^https://app\\.example\\.com/i/[A-Za-z0-9_-]{22}$";

    [Fact]
    public async Task A_new_Invoice_has_no_link_and_GenerateLink_returns_200_with_the_link_and_now_plus_7_days_and_the_same_body_as_the_read()
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(clock);
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var id = await ApprovedInvoiceIdAsync(client, provider);
        var invoice = await GetOkAsync(client, provider, InvoiceUrl(id));
        Assert.Equal((JsonValueKind.Null, JsonValueKind.Null), (invoice.GetProperty("link").ValueKind, invoice.GetProperty("linkExpiresAt").ValueKind));

        using var response = await SendAsync(client, provider, HttpMethod.Post, InvoiceLinkUrl(id));

        var generated = await AssertOkNoStoreAsync(response);
        Assert.Matches(InvoiceLinkPattern, generated.GetProperty("link").GetString()!);
        Assert.Equal(clock.GetUtcNow().AddDays(7), generated.GetProperty("linkExpiresAt").GetDateTimeOffset());
        AssertSameInvoiceContent(invoice, generated);
        Assert.Equal(generated.ToString(), (await GetOkAsync(client, provider, InvoiceUrl(id))).ToString());
    }

    [Fact]
    public async Task GenerateLink_again_while_it_works_returns_the_same_link_and_time_and_two_Invoices_get_different_links()
    {
        using var factory = await DatabaseFactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var id = await ApprovedInvoiceIdAsync(client, provider);
        var first = await GenerateInvoiceLinkAsync(client, provider, id);

        var again = await GenerateInvoiceLinkAsync(client, provider, id);
        var other = await GenerateInvoiceLinkAsync(client, provider, await ApprovedInvoiceIdAsync(client, provider));

        Assert.Equal(first.ToString(), again.ToString());
        Assert.NotEqual(first.GetProperty("link").GetString(), other.GetProperty("link").GetString());
    }

    [Fact]
    public async Task Seven_days_later_the_read_has_no_link_but_the_time_and_GenerateLink_keeps_the_token_for_a_new_7_days()
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(clock);
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var id = await ApprovedInvoiceIdAsync(client, provider);
        var first = await GenerateInvoiceLinkAsync(client, provider, id);
        await ChangeInvoiceAsync(factory, id, "LinkExpiresAt = DATEADD(day, -7, LinkExpiresAt)");

        var expired = await GetOkAsync(client, provider, InvoiceUrl(id));
        var renewed = await GenerateInvoiceLinkAsync(client, provider, id);

        Assert.Equal(JsonValueKind.Null, expired.GetProperty("link").ValueKind);
        Assert.Equal(clock.GetUtcNow(), expired.GetProperty("linkExpiresAt").GetDateTimeOffset());
        Assert.Equal(first.GetProperty("link").GetString(), renewed.GetProperty("link").GetString());
        Assert.Equal(clock.GetUtcNow().AddDays(7), renewed.GetProperty("linkExpiresAt").GetDateTimeOffset());
        AssertSameInvoiceContent(first, renewed);
    }

    // Move to Active (5.4-T1) will leave the token without a time.
    [Fact]
    public async Task GenerateLink_of_a_token_without_a_time_keeps_the_token_for_7_days_from_now()
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(clock);
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var id = await ApprovedInvoiceIdAsync(client, provider);
        var first = await GenerateInvoiceLinkAsync(client, provider, id);
        await ChangeInvoiceAsync(factory, id, "LinkExpiresAt = NULL");

        var renewed = await GenerateInvoiceLinkAsync(client, provider, id);

        Assert.Equal(first.GetProperty("link").GetString(), renewed.GetProperty("link").GetString());
        Assert.Equal(clock.GetUtcNow().AddDays(7), renewed.GetProperty("linkExpiresAt").GetDateTimeOffset());
    }

    // Decision 1: Rejected is refused too, as a Not approved Estimate.
    [Theory]
    [InlineData("Rejected")]
    [InlineData("Paid")]
    [InlineData("Canceled")]
    public async Task GenerateLink_on_an_Invoice_that_is_not_Pending_returns_not_pending_on_id_and_stores_nothing(string status)
    {
        using var factory = await DatabaseFactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var id = await ApprovedInvoiceIdAsync(client, provider);
        await ChangeInvoiceAsync(factory, id, status == "Rejected" ? "Status = 'Rejected', RejectedOn = '2026-12-04', CustomerComment = 'Too high'" : $"Status = '{status}'");
        var before = await GetOkAsync(client, provider, InvoiceUrl(id));

        using var response = await SendAsync(client, provider, HttpMethod.Post, InvoiceLinkUrl(id));

        Assert.Equal([("id", ErrorCodes.InvoiceNotPending)], await AssertValidationFailedAsync(response));
        Assert.Equal(before.ToString(), (await GetOkAsync(client, provider, InvoiceUrl(id))).ToString());
        Assert.Equal(0, await CountInvoiceLinkTokensAsync(factory, provider));
    }

    // Cancel job (Story 5.4, Design Note 5.4-T1) stops a working link at once, as the Estimate's: the read has no link and no
    // time, and Generate link on the Canceled Invoice is refused and keeps the token.
    [Fact]
    public async Task GenerateLink_on_an_Invoice_canceled_with_its_Job_returns_not_pending_on_id_keeps_the_token_and_the_read_has_no_link()
    {
        using var factory = await DatabaseFactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var (jobId, id) = await ApprovedInvoiceOfJobAsync(client, provider);
        await GenerateInvoiceLinkAsync(client, provider, id);
        var token = await InvoiceLinkTokenAsync(factory, id);
        using (var cancel = await SendAsync(client, provider, HttpMethod.Post, CancelUrl(jobId), new { version = 0 }))
        {
            Assert.Equal(HttpStatusCode.OK, cancel.StatusCode);
        }

        using var response = await SendAsync(client, provider, HttpMethod.Post, InvoiceLinkUrl(id));

        Assert.Equal([("id", ErrorCodes.InvoiceNotPending)], await AssertValidationFailedAsync(response));
        Assert.Equal(token, await InvoiceLinkTokenAsync(factory, id));
        var read = await GetOkAsync(client, provider, InvoiceUrl(id));
        Assert.Equal("Canceled", read.GetProperty("status").GetString());
        Assert.Equal(JsonValueKind.Null, read.GetProperty("link").ValueKind);
        Assert.Equal(JsonValueKind.Null, read.GetProperty("linkExpiresAt").ValueKind);
    }

    [Fact]
    public async Task Two_taps_at_once_keep_one_token_and_both_answer_200_with_it()
    {
        using var factory = await DatabaseFactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var id = await ApprovedInvoiceIdAsync(client, provider);

        var taps = await Task.WhenAll(GenerateInvoiceLinkAsync(client, provider, id), GenerateInvoiceLinkAsync(client, provider, id));

        Assert.Equal(taps[0].GetProperty("link").GetString(), taps[1].GetProperty("link").GetString());
        Assert.Equal(taps[0].GetProperty("link").GetString(), (await GetOkAsync(client, provider, InvoiceUrl(id))).GetProperty("link").GetString());
        Assert.Equal(1, await CountInvoiceLinkTokensAsync(factory, provider));
    }

    [Fact]
    public async Task Another_Providers_Invoice_is_not_found_for_Generate_and_gets_no_link_and_no_token_is_401()
    {
        using var factory = await DatabaseFactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var owner = await SignUpWithTaxAsync(client);
        var other = await SignUpWithTaxAsync(client);
        var id = await ApprovedInvoiceIdAsync(client, owner);

        using var generate = await SendAsync(client, other, HttpMethod.Post, InvoiceLinkUrl(id));
        using var missing = await SendAsync(client, other, HttpMethod.Post, InvoiceLinkUrl(Guid.NewGuid()));
        using var anonymous = await client.PostAsync(InvoiceLinkUrl(id), null);

        Assert.Equal(await AssertNotFoundProblemAsync(missing), await AssertNotFoundProblemAsync(generate));
        Assert.Equal(HttpStatusCode.Unauthorized, anonymous.StatusCode);
        Assert.Equal(0, await CountInvoiceLinkTokensAsync(factory, owner));
    }

    private static string InvoiceUrl(Guid invoiceId) => $"{InvoicesUrl}/{invoiceId}";

    private static string InvoiceLinkUrl(Guid invoiceId) => $"{InvoiceUrl(invoiceId)}/link";

    // Generate link never changes these (the card).
    private static void AssertSameInvoiceContent(JsonElement expected, JsonElement actual, int versionsLater = 0)
    {
        foreach (var name in new[] { "id", "number", "status", "total", "items" })
        {
            Assert.Equal(expected.GetProperty(name).ToString(), actual.GetProperty(name).ToString());
        }

        Assert.Equal(expected.GetProperty("version").GetInt32() + versionsLater, actual.GetProperty("version").GetInt32());
    }

    // A new Job whose Estimate the Customer approved from its link; returns the id of the Pending Invoice it made.
    private static async Task<Guid> ApprovedInvoiceIdAsync(HttpClient client, SignedUpProvider provider)
    {
        var (jobId, _, token) = await LinkedEstimateAsync(client, provider, ValidEstimateBody());
        using (var approved = await AnswerFromLinkAsync(client, token, ApproveRoute, version: 0))
        {
            Assert.Equal(HttpStatusCode.OK, approved.StatusCode);
        }

        return (await GetJobAsync(client, provider, jobId)).GetProperty("invoice").GetProperty("id").GetGuid();
    }

    private static async Task<JsonElement> GenerateInvoiceLinkAsync(HttpClient client, SignedUpProvider provider, Guid invoiceId)
    {
        using var response = await SendAsync(client, provider, HttpMethod.Post, InvoiceLinkUrl(invoiceId));
        return await AssertOkNoStoreAsync(response);
    }

    // Changes the Invoice row past the API: the statuses and the link time no endpoint sets yet. The assignment is test text only.
    private static async Task ChangeInvoiceAsync(ApiFactory factory, Guid invoiceId, string assignment)
    {
        await using var scope = factory.Services.CreateAsyncScope();
#pragma warning disable EF1002 // A constant assignment written in the test; the id is a parameter.
        await scope.ServiceProvider.GetRequiredService<AppDbContext>().Database
            .ExecuteSqlRawAsync($"UPDATE Invoices SET {assignment} WHERE Id = @p0", invoiceId);
#pragma warning restore EF1002
    }

    /// <summary>The Invoice's stored token, read past the API.</summary>
    private static async Task<string?> InvoiceLinkTokenAsync(ApiFactory factory, Guid invoiceId)
    {
        await using var scope = factory.Services.CreateAsyncScope();
        return await scope.ServiceProvider.GetRequiredService<AppDbContext>().Database
            .SqlQuery<string?>($"SELECT LinkToken AS [Value] FROM Invoices WHERE Id = {invoiceId}")
            .SingleAsync();
    }

    /// <summary>The Provider's Invoices with a token in the database, read past the API.</summary>
    private static async Task<int> CountInvoiceLinkTokensAsync(ApiFactory factory, SignedUpProvider provider)
    {
        await using var scope = factory.Services.CreateAsyncScope();
        return await scope.ServiceProvider.GetRequiredService<AppDbContext>().Database
            .SqlQuery<int>($"SELECT COUNT(*) AS [Value] FROM Invoices WHERE ProviderId = {provider.Id} AND LinkToken IS NOT NULL")
            .SingleAsync();
    }
}