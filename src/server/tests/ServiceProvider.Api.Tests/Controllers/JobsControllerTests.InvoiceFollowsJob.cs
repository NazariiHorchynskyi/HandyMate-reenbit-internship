using System.Net;
using System.Text.Json;

using ServiceProvider.Api.Errors;
using ServiceProvider.Api.Tests.TestSupport;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Api.Tests.Controllers;

/// <summary>
/// The Invoice follows its Job through the real actions (Story 5.4, Design Note 5.4-T1): Cancel job cancels it and stops its link,
/// Move to Active brings it back to Pending with the link stopped until Generate link, a Paid Invoice (a Completed Job, set by SQL
/// until Epic 8) is locked, and a second answer of the Estimate never makes a second Invoice.
/// </summary>
public sealed partial class JobsControllerTests
{
    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task An_Invoice_is_canceled_with_its_Job_and_comes_back_Pending_with_the_same_link_only_after_Generate(bool fromEstimate)
    {
        var now = DateTimeOffset.UtcNow;
        using var factory = await DatabaseFactoryAsync(new FixedTimeProvider(now));
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var (jobId, invoiceId) = fromEstimate
            ? await ApprovedInvoiceOfJobAsync(client, provider)
            : await DirectInvoiceOfJobAsync(client, provider);
        var link = (await GenerateInvoiceLinkAsync(client, provider, invoiceId)).GetProperty("link").GetString()!;
        var token = await InvoiceLinkTokenAsync(factory, invoiceId);

        using (var cancel = await SendAsync(client, provider, HttpMethod.Post, CancelUrl(jobId), new { version = 0 }))
        {
            var job = await AssertOkNoStoreAsync(cancel);
            Assert.Equal("Canceled", job.GetProperty("invoice").GetProperty("status").GetString());
            if (fromEstimate)
            {
                Assert.Equal("Canceled", job.GetProperty("estimate").GetProperty("status").GetString());
            }
        }

        AssertInvoiceRead(await GetOkAsync(client, provider, InvoiceUrl(invoiceId)), "Canceled", version: 1);

        using (var moved = await SendAsync(client, provider, HttpMethod.Post, MoveToActiveUrl(jobId), new { version = 1 }))
        {
            var job = await AssertOkNoStoreAsync(moved);
            Assert.Equal("Pending", job.GetProperty("invoice").GetProperty("status").GetString());
            if (fromEstimate)
            {
                Assert.Equal("Draft", job.GetProperty("estimate").GetProperty("status").GetString());
            }
        }

        AssertInvoiceRead(await GetOkAsync(client, provider, InvoiceUrl(invoiceId)), "Pending", version: 2);
        Assert.Equal(token, await InvoiceLinkTokenAsync(factory, invoiceId));

        var generated = await GenerateInvoiceLinkAsync(client, provider, invoiceId);

        Assert.Equal(link, generated.GetProperty("link").GetString());
        Assert.Equal(now.AddDays(7), generated.GetProperty("linkExpiresAt").GetDateTimeOffset());
        Assert.Equal(("I-0001", "Pending"), (generated.GetProperty("number").GetString(), generated.GetProperty("status").GetString()));
    }

    [Fact]
    public async Task A_Paid_Invoice_of_a_Completed_Job_refuses_Cancel_job_Delete_job_and_Generate_link_and_nothing_changes()
    {
        using var factory = await DatabaseFactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var (jobId, invoiceId) = await ApprovedInvoiceOfJobAsync(client, provider);
        await GenerateInvoiceLinkAsync(client, provider, invoiceId);
        await CompleteJobAsync(provider, jobId);
        await ChangeInvoiceAsync(factory, invoiceId, "Status = 'Paid'");
        var jobBefore = await GetJobAsync(client, provider, jobId);
        var invoiceBefore = await GetOkAsync(client, provider, InvoiceUrl(invoiceId));
        Assert.Equal(("Completed", "Paid"), (jobBefore.GetProperty("status").GetString(), invoiceBefore.GetProperty("status").GetString()));
        var version = jobBefore.GetProperty("version").GetInt32();

        using (var cancel = await SendAsync(client, provider, HttpMethod.Post, CancelUrl(jobId), new { version }))
        {
            Assert.Equal([("id", ErrorCodes.JobCompletedLocked)], await AssertValidationFailedAsync(cancel));
        }

        using (var delete = await SendAsync(client, provider, HttpMethod.Delete, JobUrl(jobId)))
        {
            Assert.Equal([("id", ErrorCodes.JobCompletedLocked)], await AssertValidationFailedAsync(delete));
        }

        using (var generate = await SendAsync(client, provider, HttpMethod.Post, InvoiceLinkUrl(invoiceId)))
        {
            Assert.Equal([("id", ErrorCodes.InvoiceNotPending)], await AssertValidationFailedAsync(generate));
        }

        Assert.Equal(jobBefore.ToString(), (await GetJobAsync(client, provider, jobId)).ToString());
        Assert.Equal(invoiceBefore.ToString(), (await GetOkAsync(client, provider, InvoiceUrl(invoiceId))).ToString());
    }

    // Story 5.4: once the Job has an Invoice, the Estimate no longer changes it.
    [Theory]
    [InlineData(ApproveRoute)]
    [InlineData(RejectRoute)]
    public async Task After_Cancel_and_Move_to_Active_a_second_answer_of_the_Estimate_keeps_the_one_Invoice_Pending(string route)
    {
        using var factory = await DatabaseFactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var (jobId, estimateId, token) = await LinkedEstimateAsync(client, provider, ValidEstimateBody());
        using (var approved = await AnswerFromLinkAsync(client, token, ApproveRoute, version: 0))
        {
            Assert.Equal(HttpStatusCode.OK, approved.StatusCode);
        }

        var first = (await GetJobAsync(client, provider, jobId)).GetProperty("invoice");
        using (var cancel = await SendAsync(client, provider, HttpMethod.Post, CancelUrl(jobId), new { version = 0 }))
        {
            Assert.Equal("Canceled", (await AssertOkNoStoreAsync(cancel)).GetProperty("invoice").GetProperty("status").GetString());
        }

        using (var moved = await SendAsync(client, provider, HttpMethod.Post, MoveToActiveUrl(jobId), new { version = 1 }))
        {
            Assert.Equal(HttpStatusCode.OK, moved.StatusCode);
        }

        await GenerateLinkAsync(client, provider, estimateId);

        using (var again = await AnswerFromLinkAsync(client, token, route, version: 3))
        {
            Assert.Equal(HttpStatusCode.OK, again.StatusCode);
        }

        var invoice = (await GetJobAsync(client, provider, jobId)).GetProperty("invoice");
        Assert.Equal(
            (first.GetProperty("id").GetGuid(), first.GetProperty("number").GetString(), "Pending"),
            (invoice.GetProperty("id").GetGuid(), invoice.GetProperty("number").GetString(), invoice.GetProperty("status").GetString()));
        Assert.Equal(1, await CountInvoicesAsync(factory, provider));
        var expected = route == ApproveRoute ? "Approved" : "NotApproved";
        Assert.Equal(expected, (await GetOkAsync(client, provider, EstimateUrl(estimateId))).GetProperty("status").GetString());
    }

    // The Invoice's status, its version, and no link or link time: the link is stopped after Cancel and after Move to Active.
    private static void AssertInvoiceRead(JsonElement invoice, string status, int version)
    {
        Assert.Equal((status, version, "I-0001"), (invoice.GetProperty("status").GetString(), invoice.GetProperty("version").GetInt32(), invoice.GetProperty("number").GetString()));
        Assert.Equal(JsonValueKind.Null, invoice.GetProperty("link").ValueKind);
        Assert.Equal(JsonValueKind.Null, invoice.GetProperty("linkExpiresAt").ValueKind);
    }

    /// <summary>A Job whose Estimate the Customer approved from its link, and its Pending Invoice I-0001.</summary>
    private static async Task<(Guid JobId, Guid InvoiceId)> ApprovedInvoiceOfJobAsync(HttpClient client, SignedUpProvider provider)
    {
        var (jobId, _, token) = await LinkedEstimateAsync(client, provider, ValidEstimateBody());
        using (var approved = await AnswerFromLinkAsync(client, token, ApproveRoute, version: 0))
        {
            Assert.Equal(HttpStatusCode.OK, approved.StatusCode);
        }

        return (jobId, (await GetJobAsync(client, provider, jobId)).GetProperty("invoice").GetProperty("id").GetGuid());
    }

    /// <summary>A Job with no Estimate and its Pending Invoice I-0001, made directly (Story 5.2).</summary>
    private static async Task<(Guid JobId, Guid InvoiceId)> DirectInvoiceOfJobAsync(HttpClient client, SignedUpProvider provider)
    {
        var (jobId, invoice) = await CreateDirectInvoiceAsync(client, provider);
        return (jobId, invoice.GetProperty("id").GetGuid());
    }
}