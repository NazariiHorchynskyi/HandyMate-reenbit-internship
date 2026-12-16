using System.Net;

using ServiceProvider.Api.Tests.TestSupport;

namespace ServiceProvider.Api.Tests.Controllers;

/// <summary>
/// The <c>subtotal</c> of the Job's Invoice in <c>GET /api/jobs/{id}</c> (Story 6.4, Design Note 6.3/6.4/6.5-T1), which the client
/// works out the Job Profit from: the stored subtotal of the Invoice, without the sales tax, also after an edit.
/// </summary>
public sealed partial class JobsControllerTests
{
    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task The_Jobs_Invoice_has_the_stored_subtotal_of_the_Invoice_also_after_an_edit(bool fromEstimate)
    {
        using var factory = await DatabaseFactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var (jobId, invoiceId) = fromEstimate ? await ApprovedInvoiceOfJobAsync(client, provider) : await DirectInvoiceOfJobAsync(client, provider);

        var created = await GetOkAsync(client, provider, InvoiceUrl(invoiceId));
        var summary = (await GetJobAsync(client, provider, jobId)).GetProperty("invoice");
        Assert.Equal(created.GetProperty("subtotal").GetRawText(), summary.GetProperty("subtotal").GetRawText());
        Assert.NotEqual(summary.GetProperty("total").GetDecimal(), summary.GetProperty("subtotal").GetDecimal());

        using (var edit = await SendAsync(client, provider, HttpMethod.Put, InvoiceUrl(invoiceId), EditBody(version: 0)))
        {
            Assert.Equal(HttpStatusCode.OK, edit.StatusCode);
        }

        var edited = (await GetJobAsync(client, provider, jobId)).GetProperty("invoice");
        Assert.Equal((206.00m, 209.71m), (edited.GetProperty("subtotal").GetDecimal(), edited.GetProperty("total").GetDecimal()));
    }
}