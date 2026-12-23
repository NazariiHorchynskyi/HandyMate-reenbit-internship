using System.Net;
using System.Text.Json;

using ServiceProvider.Api.Tests.TestSupport;

namespace ServiceProvider.Api.Tests.Controllers;

/// <summary>
/// The Job title and the company block of <c>GET /api/invoices/{id}</c> and of the Generate link answer (Story 5.3, Design Note
/// 5.3-T1), as the Estimate's (4.1-T1): both read live, so an edit of the Job and of the profile shows on the Invoice; another
/// Provider still gets 404. Through real HTTP and SQL Server.
/// </summary>
public sealed partial class JobsControllerTests
{
    [Fact]
    public async Task The_Invoice_has_the_Job_title_and_the_company_block_read_live_in_the_read_and_the_GenerateLink_answer()
    {
        using var factory = await DatabaseFactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var id = await ApprovedInvoiceIdAsync(client, provider);
        var invoice = await GetOkAsync(client, provider, InvoiceUrl(id));
        var jobId = invoice.GetProperty("jobId").GetGuid();
        var job = await GetJobAsync(client, provider, jobId);
        Assert.Equal(job.GetProperty("description").GetString(), invoice.GetProperty("jobDescription").GetString());
        var company = invoice.GetProperty("company");
        Assert.Equal(["address", "businessName", "logoUrl", "phones"], PropertyNames(company));
        Assert.Equal(
            (JsonValueKind.Null, JsonValueKind.Null, JsonValueKind.Null),
            (company.GetProperty("logoUrl").ValueKind, company.GetProperty("businessName").ValueKind, company.GetProperty("address").ValueKind));
        Assert.Empty(company.GetProperty("phones").EnumerateArray());

        using (var onboarded = await SendAsync(client, provider, HttpMethod.Post, $"/api/providers/{provider.Id}/onboarding", new { businessName = "Acme Plumbing", phone = "5552345678" }))
        {
            Assert.True(onboarded.IsSuccessStatusCode, await onboarded.Content.ReadAsStringAsync());
        }

        using (var edited = await SendAsync(client, provider, HttpMethod.Put, JobUrl(jobId), new { description = "Replace the valve", address = job.GetProperty("address").GetString(), version = job.GetProperty("version").GetInt32() }))
        {
            Assert.Equal(HttpStatusCode.OK, edited.StatusCode);
        }

        var changed = await GetOkAsync(client, provider, InvoiceUrl(id));
        Assert.Equal("Replace the valve", changed.GetProperty("jobDescription").GetString());
        Assert.Equal("Acme Plumbing", changed.GetProperty("company").GetProperty("businessName").GetString());
        Assert.Equal(["5552345678"], changed.GetProperty("company").GetProperty("phones").EnumerateArray().Select(phone => phone.GetString()));
        Assert.Equal(JsonValueKind.Null, changed.GetProperty("company").GetProperty("logoUrl").ValueKind);
        // The new Job title is a new version of the Pending Invoice, so the Customer's open page is told (BUG-054).
        AssertSameInvoiceContent(invoice, changed, versionsLater: 1);

        var generated = await GenerateInvoiceLinkAsync(client, provider, id);
        Assert.Equal(changed.GetProperty("jobDescription").GetString(), generated.GetProperty("jobDescription").GetString());
        Assert.Equal(changed.GetProperty("company").ToString(), generated.GetProperty("company").ToString());

        var stranger = await SignUpAsync(client);
        using var other = await SendAsync(client, stranger, HttpMethod.Get, InvoiceUrl(id));
        await AssertNotFoundProblemAsync(other);
    }
}