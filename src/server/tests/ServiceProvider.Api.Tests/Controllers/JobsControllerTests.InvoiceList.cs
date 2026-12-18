using System.Net;
using System.Text.Json;

using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

using ServiceProvider.Api.Errors;
using ServiceProvider.Api.Tests.TestSupport;
using ServiceProvider.Infrastructure.Persistence;

namespace ServiceProvider.Api.Tests.Controllers;

/// <summary><c>GET /api/invoices</c> (Story 5.5, Design Note 5.5-T1): every Invoice of the Provider, the isolation between Providers, an Invoice beside its Estimate and the 401.</summary>
public sealed partial class JobsControllerTests
{
    private static readonly string[] InvoiceListItemPropertyNames =
        ["address", "createdOn", "customerName", "id", "jobId", "jobTitle", "number", "status", "total"];

    [Fact]
    public async Task InvoiceList_with_no_Invoices_returns_200_no_store_and_no_items()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);

        using var response = await SendAsync(client, provider, HttpMethod.Get, InvoicesUrl);

        var list = await AssertOkNoStoreAsync(response);
        Assert.Equal(["items"], PropertyNames(list));
        Assert.Empty(list.GetProperty("items").EnumerateArray());
    }

    [Fact]
    public async Task InvoiceList_returns_a_row_with_the_Job_title_and_the_stored_total_and_never_another_Providers_Invoice()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var providerA = await SignUpWithTaxAsync(client);
        var providerB = await SignUpWithTaxAsync(client);
        var (jobId, invoice) = await CreateDirectInvoiceAsync(client, providerA);
        var (_, invoiceOfB) = await CreateDirectInvoiceAsync(client, providerB);

        using var listA = await SendAsync(client, providerA, HttpMethod.Get, InvoicesUrl);
        using var listB = await SendAsync(client, providerB, HttpMethod.Get, InvoicesUrl);

        var row = Assert.Single((await AssertOkNoStoreAsync(listA)).GetProperty("items").EnumerateArray());
        Assert.Equal(InvoiceListItemPropertyNames, PropertyNames(row));
        Assert.Equal(invoice.GetProperty("id").GetGuid(), row.GetProperty("id").GetGuid());
        Assert.Equal(jobId, row.GetProperty("jobId").GetGuid());
        Assert.Equal("Pending", row.GetProperty("status").GetString());
        Assert.Equal(invoice.GetProperty("number").GetString(), row.GetProperty("number").GetString());
        Assert.Equal(invoice.GetProperty("total").GetDecimal(), row.GetProperty("total").GetDecimal());
        Assert.False(string.IsNullOrEmpty(row.GetProperty("jobTitle").GetString()));
        var rowOfB = Assert.Single((await AssertOkNoStoreAsync(listB)).GetProperty("items").EnumerateArray());
        Assert.Equal(invoiceOfB.GetProperty("id").GetGuid(), rowOfB.GetProperty("id").GetGuid());
    }

    [Fact]
    public async Task InvoiceList_has_the_Invoice_of_an_approved_Estimate_while_the_Estimate_stays_in_the_Estimates_list()
    {
        using var factory = await DatabaseFactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var (jobId, estimateId, token) = await LinkedEstimateAsync(client, provider, ValidEstimateBody());
        using (var approved = await AnswerFromLinkAsync(client, token, ApproveRoute, version: 0))
        {
            Assert.Equal(HttpStatusCode.OK, approved.StatusCode);
        }

        var invoices = (await GetOkAsync(client, provider, InvoicesUrl)).GetProperty("items");
        var estimates = (await GetOkAsync(client, provider, EstimatesUrl)).GetProperty("items");

        var row = Assert.Single(invoices.EnumerateArray());
        Assert.Equal((jobId, "Pending", "I-0001"), (row.GetProperty("jobId").GetGuid(), row.GetProperty("status").GetString(), row.GetProperty("number").GetString()));
        var estimateRow = Assert.Single(estimates.EnumerateArray());
        Assert.Equal((estimateId, "Approved"), (estimateRow.GetProperty("id").GetGuid(), estimateRow.GetProperty("status").GetString()));
    }

    [Fact]
    public async Task InvoiceList_shows_every_status_and_a_null_address_and_the_highest_number_first_on_the_same_day()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var invoices = new List<JsonElement>();
        for (var i = 0; i < 4; i++)
        {
            invoices.Add((await CreateDirectInvoiceAsync(client, provider)).Invoice);
        }

        await using (var scope = factory.Services.CreateAsyncScope())
        {
            var database = scope.ServiceProvider.GetRequiredService<AppDbContext>().Database;
            await database.ExecuteSqlAsync($"UPDATE Invoices SET Status = 'Rejected', RejectedOn = '2026-12-04', CustomerComment = 'Too high' WHERE Id = {invoices[1].GetProperty("id").GetGuid()}");
            await database.ExecuteSqlAsync($"UPDATE Invoices SET Status = 'Paid' WHERE Id = {invoices[2].GetProperty("id").GetGuid()}");
            await database.ExecuteSqlAsync($"UPDATE Invoices SET Status = 'Canceled', Address = NULL WHERE Id = {invoices[3].GetProperty("id").GetGuid()}");
        }

        var rows = (await GetOkAsync(client, provider, InvoicesUrl)).GetProperty("items").EnumerateArray().ToList();

        // All four were made on the same day, so only the number tie-break orders them.
        Assert.Equal(["I-0004", "I-0003", "I-0002", "I-0001"], rows.Select(row => row.GetProperty("number").GetString()));
        Assert.Equal(["Canceled", "Paid", "Rejected", "Pending"], rows.Select(row => row.GetProperty("status").GetString()));
        Assert.Equal(JsonValueKind.Null, rows[0].GetProperty("address").ValueKind);
        var made = invoices[0];
        var last = rows[3];
        Assert.Equal(made.GetProperty("createdOn").GetString(), last.GetProperty("createdOn").GetString());
        Assert.Matches(@"^\d{4}-\d{2}-\d{2}$", last.GetProperty("createdOn").GetString()!);
        Assert.Equal(made.GetProperty("customerName").GetString(), last.GetProperty("customerName").GetString());
        Assert.Equal(made.GetProperty("address").GetString(), last.GetProperty("address").GetString());
        Assert.Equal(made.GetProperty("total").GetRawText(), last.GetProperty("total").GetRawText());
    }

    [Fact]
    public async Task InvoiceList_without_a_token_returns_401()
    {
        using var factory = ApiFactory.Shared();
        using var client = factory.CreateClient();

        using var response = await client.GetAsync(new Uri(InvoicesUrl, UriKind.Relative));

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        using var problem = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.Equal(ErrorCodes.Unauthorized, problem.RootElement.GetProperty("code").GetString());
    }
}