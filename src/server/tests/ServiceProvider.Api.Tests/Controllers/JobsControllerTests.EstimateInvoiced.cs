using System.Net;

using ServiceProvider.Api.Errors;
using ServiceProvider.Api.Tests.TestSupport;

namespace ServiceProvider.Api.Tests.Controllers;

/// <summary>
/// The Estimate stays locked while its Job has an Invoice, through real HTTP and SQL Server (Story 5.1, Design Note 5.1-T1):
/// after Cancel job and Move to Active the Estimate is a Draft again, but Edit, Delete and Revise answer
/// <c>estimate.invoiced</c> on <c>id</c> and change nothing; Generate link still works. A Job without an Invoice is not touched.
/// </summary>
public sealed partial class JobsControllerTests
{
    [Fact]
    public async Task An_Estimate_whose_Job_has_an_Invoice_refuses_Edit_Delete_and_Revise_after_Move_to_Active_but_still_gets_its_link()
    {
        using var factory = await DatabaseFactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var (jobId, estimateId, token) = await LinkedEstimateAsync(client, provider, ValidEstimateBody());
        using (var approved = await AnswerFromLinkAsync(client, token, ApproveRoute, version: 0))
        {
            Assert.Equal(HttpStatusCode.OK, approved.StatusCode);
        }

        await CancelAndMoveToActiveAsync(client, provider, jobId, jobVersion: 0);
        var draft = await GetOkAsync(client, provider, EstimateUrl(estimateId));
        Assert.Equal(("Draft", 3), (draft.GetProperty("status").GetString(), draft.GetProperty("version").GetInt32()));

        using (var edit = await SendAsync(client, provider, HttpMethod.Put, EstimateUrl(estimateId), new { items = new[] { EstimateItem("Labor", 80m, "Service", false, 1) }, version = 3 }))
        {
            Assert.Equal([("id", ErrorCodes.EstimateInvoiced)], await AssertValidationFailedAsync(edit));
        }

        using (var delete = await SendAsync(client, provider, HttpMethod.Delete, $"{EstimateUrl(estimateId)}?version=3"))
        {
            Assert.Equal([("id", ErrorCodes.EstimateInvoiced)], await AssertValidationFailedAsync(delete));
        }

        Assert.Equal(draft.ToString(), (await GetOkAsync(client, provider, EstimateUrl(estimateId))).ToString());

        // Generate link changes no item: the Customer has to approve again, so it stays allowed.
        Assert.Equal(estimateId, (await GenerateLinkAsync(client, provider, estimateId)).GetProperty("id").GetGuid());
        using (var rejected = await AnswerFromLinkAsync(client, token, RejectRoute, version: 3))
        {
            Assert.Equal(HttpStatusCode.OK, rejected.StatusCode);
        }

        var notApproved = await GetOkAsync(client, provider, EstimateUrl(estimateId));
        Assert.Equal(("NotApproved", 4), (notApproved.GetProperty("status").GetString(), notApproved.GetProperty("version").GetInt32()));
        using (var revise = await ReviseAsync(client, provider, estimateId, 4, EstimateItem("Valve", 40m, "Material", true, 2)))
        {
            Assert.Equal([("id", ErrorCodes.EstimateInvoiced)], await AssertValidationFailedAsync(revise));
        }

        Assert.Equal(notApproved.ToString(), (await GetOkAsync(client, provider, EstimateUrl(estimateId))).ToString());
        Assert.Equal(1, await CountInvoicesAsync(factory, provider));
    }

    [Fact]
    public async Task An_Estimate_whose_Job_has_no_Invoice_still_revises_edits_and_deletes_after_Cancel_and_Move_to_Active()
    {
        using var factory = await DatabaseFactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var (jobId, estimateId, token) = await LinkedEstimateAsync(client, provider, ValidEstimateBody());
        using (var rejected = await AnswerFromLinkAsync(client, token, RejectRoute, version: 0))
        {
            Assert.Equal(HttpStatusCode.OK, rejected.StatusCode);
        }

        using (var revise = await ReviseAsync(client, provider, estimateId, 1, EstimateItem("Valve", 40m, "Material", true, 2)))
        {
            Assert.Equal(HttpStatusCode.OK, revise.StatusCode);
        }

        await CancelAndMoveToActiveAsync(client, provider, jobId, jobVersion: 0);
        using (var edit = await SendAsync(client, provider, HttpMethod.Put, EstimateUrl(estimateId), new { items = new[] { EstimateItem("Labor", 80m, "Service", false, 1) }, version = 4 }))
        {
            Assert.Equal(5, (await AssertOkNoStoreAsync(edit)).GetProperty("version").GetInt32());
        }

        using (var delete = await SendAsync(client, provider, HttpMethod.Delete, $"{EstimateUrl(estimateId)}?version=5"))
        {
            Assert.Equal(HttpStatusCode.NoContent, delete.StatusCode);
        }

        Assert.Equal(0, await CountInvoicesAsync(factory, provider));
    }

    // Story 5.4 (Design Note 5.4-T1): the Estimate screen hides Edit and Revise by hasInvoice, in the read and in the Generate
    // link answer.
    [Fact]
    public async Task HasInvoice_is_false_until_the_Job_has_an_Invoice_and_true_after_in_the_read_and_the_Generate_link_answer()
    {
        using var factory = await DatabaseFactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var (jobId, estimateId, token) = await LinkedEstimateAsync(client, provider, ValidEstimateBody());
        Assert.False((await GetOkAsync(client, provider, EstimateUrl(estimateId))).GetProperty("hasInvoice").GetBoolean());
        Assert.False((await GenerateLinkAsync(client, provider, estimateId)).GetProperty("hasInvoice").GetBoolean());
        using (var approved = await AnswerFromLinkAsync(client, token, ApproveRoute, version: 0))
        {
            Assert.Equal(HttpStatusCode.OK, approved.StatusCode);
        }

        Assert.True((await GetOkAsync(client, provider, EstimateUrl(estimateId))).GetProperty("hasInvoice").GetBoolean());

        await CancelAndMoveToActiveAsync(client, provider, jobId, jobVersion: 0);

        Assert.True((await GenerateLinkAsync(client, provider, estimateId)).GetProperty("hasInvoice").GetBoolean());
    }

    // Cancels the Job and moves it back to Active: its Estimate, in any status, is a Draft again and its version rises by 2.
    private static async Task CancelAndMoveToActiveAsync(HttpClient client, SignedUpProvider provider, Guid jobId, int jobVersion)
    {
        using (var cancel = await SendAsync(client, provider, HttpMethod.Post, CancelUrl(jobId), new { version = jobVersion }))
        {
            Assert.Equal(HttpStatusCode.OK, cancel.StatusCode);
        }

        using var moved = await SendAsync(client, provider, HttpMethod.Post, MoveToActiveUrl(jobId), new { version = jobVersion + 1 });
        Assert.Equal(HttpStatusCode.OK, moved.StatusCode);
    }
}