using System.Net;

using ServiceProvider.Api.Errors;

namespace ServiceProvider.Api.Tests.Controllers;

/// <summary>
/// <c>POST /api/jobs/{jobId}/estimates</c> on a Job with an Invoice (Story 4.5, Design Note 4.5-T1), with a real Invoice: made
/// through <c>POST /api/jobs/{jobId}/invoices</c> or by approving an Estimate. The Job carries its Invoice, so nothing is asked
/// of a separate port.
/// </summary>
public sealed partial class JobsControllerTests
{
    [Fact]
    public async Task A_Job_with_an_Invoice_returns_400_job_invoiced_on_jobId_saves_nothing_and_uses_no_number()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var (jobId, _) = await CreateDirectInvoiceAsync(client, provider);

        using var response = await SendAsync(client, provider, HttpMethod.Post, EstimatesOf(jobId), ValidEstimateBody());

        Assert.Equal([("jobId", ErrorCodes.JobInvoiced)], await AssertValidationFailedAsync(response));
        Assert.Equal(0, await CountEstimatesAsync(factory, provider));
        Assert.Equal(0, await CountLineItemsAsync(factory, provider));
        Assert.Equal((1, 0), await LastNumbersAsync(factory, provider));
    }

    [Theory]
    [InlineData("Canceled", "job.locked")]
    [InlineData("Completed", "job.completed_locked")]
    public async Task A_locked_Job_with_an_Invoice_returns_its_lock_code_before_job_invoiced(string status, string code)
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var (jobId, _) = await CreateDirectInvoiceAsync(client, provider);
        var locked = await LockJobAsync(client, provider, await GetJobAsync(client, provider, jobId), status);

        using var response = await SendAsync(client, provider, HttpMethod.Post, EstimatesOf(locked.GetProperty("id").GetGuid()), ValidEstimateBody());

        Assert.Equal([("jobId", code)], await AssertValidationFailedAsync(response));
        Assert.Equal(0, await CountEstimatesAsync(factory, provider));
    }

    [Fact]
    public async Task A_Job_with_an_Estimate_and_an_Invoice_returns_409_estimate_already_exists()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var (jobId, _, token) = await LinkedEstimateAsync(client, provider, ValidEstimateBody());
        using (var approved = await AnswerFromLinkAsync(client, token, ApproveRoute, version: 0))
        {
            Assert.Equal(HttpStatusCode.OK, approved.StatusCode);
        }

        using var response = await SendAsync(client, provider, HttpMethod.Post, EstimatesOf(jobId), ValidEstimateBody());

        await AssertEstimateAlreadyExistsAsync(response);
        Assert.Equal(1, await CountEstimatesAsync(factory, provider));
    }

    [Fact]
    public async Task The_Invoice_is_answered_before_the_items_and_the_tax_rate()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        // No tax rate set up, so a Taxable item alone would be estimate.tax_rate_required.
        var provider = await SignUpAsync(client);
        var created = await CreateJobWithVisitsAsync(client, provider, Visit(Day(1), "09:00:00", "10:00:00", "Inspect the leak"));
        var jobId = created.GetProperty("id").GetGuid();
        using (var invoice = await SendAsync(client, provider, HttpMethod.Post, InvoicesOf(jobId), new { items = new[] { EstimateItem("Labor", 80m, "Service", false, 1) } }))
        {
            Assert.Equal(HttpStatusCode.Created, invoice.StatusCode);
        }

        foreach (var body in new object[]
        {
            new { items = Array.Empty<object>() },
            new { items = Enumerable.Repeat(EstimateItem("Valve", 45m, "Material", true, 2), 21).ToArray() },
            new { items = new[] { EstimateItem("Valve", 45m, "Material", true, 0) } },
            ValidEstimateBody(),
        })
        {
            using var response = await SendAsync(client, provider, HttpMethod.Post, EstimatesOf(jobId), body);

            Assert.Equal([("jobId", ErrorCodes.JobInvoiced)], await AssertValidationFailedAsync(response));
        }

        Assert.Equal(0, await CountEstimatesAsync(factory, provider));
    }

    [Fact]
    public async Task Another_Providers_Job_with_an_Invoice_returns_404()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var owner = await SignUpWithTaxAsync(client);
        var other = await SignUpWithTaxAsync(client);
        var (jobId, _) = await CreateDirectInvoiceAsync(client, owner);

        using var foreign = await SendAsync(client, other, HttpMethod.Post, EstimatesOf(jobId), ValidEstimateBody());

        await AssertNotFoundProblemAsync(foreign);
        Assert.Equal(0, await CountEstimatesAsync(factory, owner));
    }
}