using System.Net;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;

using Microsoft.AspNetCore.Http.Metadata;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

using ServiceProvider.Api.Errors;
using ServiceProvider.Api.Tests.TestSupport;
using ServiceProvider.Infrastructure.Persistence;

namespace ServiceProvider.Api.Tests.Controllers;

/// <summary>
/// <c>POST /api/invoices/{id}/revise</c> and the Provider's side of a rejection (Stories 5.10 and 5.11, Design Note 5.10/5.11-T1),
/// the twin of the Estimate's Revise: a Rejected Invoice gets new Line items and is Pending again with its link working for a new
/// 7 days, the comment kept until the next Reject and the version raised by 1; the refusals and their order; Cancel keeps the
/// rejection and Move to Active clears it; the isolation between Providers. The Customer rejects through the public route.
/// </summary>
public sealed partial class JobsControllerTests
{
    private const string InvoiceComment = "Can you do $150?";
    private const string SecondInvoiceComment = "Is $140 ok?";

    [Fact]
    public async Task ReviseInvoice_returns_200_with_a_Pending_Invoice_the_new_totals_the_same_number_day_and_link_for_a_new_7_days_version_plus_1_and_the_same_body_as_the_read()
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(clock);
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var rejected = await RejectedInvoiceAsync(client, provider);
        // The old link still works for 6 more days; Revise starts a new 7 days anyway.
        await ChangeInvoiceAsync(factory, rejected.Id, $"LinkExpiresAt = DATEADD(day, -6, SYSDATETIMEOFFSET())");

        using var response = await ReviseInvoiceAsync(client, provider, rejected.Id, 1, EstimateItem("Valve", 40m, "Material", true, 2));

        var revised = await AssertOkNoStoreAsync(response);
        Assert.Equal(DirectInvoicePropertyNames, PropertyNames(revised));
        Assert.Equal(("Pending", 2), (revised.GetProperty("status").GetString(), revised.GetProperty("version").GetInt32()));
        Assert.Equal((80m, 6.60m, 86.60m), (
            revised.GetProperty("subtotal").GetDecimal(),
            revised.GetProperty("tax").GetDecimal(),
            revised.GetProperty("total").GetDecimal()));
        foreach (var name in new[] { "id", "number", "createdOn", "customerName", "customerPhone", "address", "jobId", "link" })
        {
            Assert.Equal(rejected.Invoice.GetProperty(name).ToString(), revised.GetProperty(name).ToString());
        }

        Assert.Equal(clock.GetUtcNow().AddDays(7), revised.GetProperty("linkExpiresAt").GetDateTimeOffset());
        Assert.Equal(JsonValueKind.Null, revised.GetProperty("rejectedOn").ValueKind);
        Assert.Equal(JsonValueKind.Null, revised.GetProperty("customerComment").ValueKind);
        Assert.Equal(InvoiceComment, await StoredInvoiceCommentAsync(factory, rejected.Id));

        using var read = await SendAsync(client, provider, HttpMethod.Get, InvoiceUrl(rejected.Id));
        Assert.Equal(revised.ToString(), (await AssertOkNoStoreAsync(read)).ToString());
        var job = await GetJobAsync(client, provider, rejected.JobId);
        Assert.Equal(("Pending", "Active"), (job.GetProperty("invoice").GetProperty("status").GetString(), job.GetProperty("status").GetString()));
        Assert.Equal(1, await CountInvoiceEventsAsync(factory, rejected.Id));
    }

    [Fact]
    public async Task A_Rejected_Invoice_shows_rejectedOn_and_the_comment_to_the_Provider_and_Rejected_on_the_Jobs_invoice_summary()
    {
        using var factory = await DatabaseFactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);

        var rejected = await RejectedInvoiceAsync(client, provider);

        var invoice = rejected.Invoice;
        Assert.Equal(("Rejected", InvoiceComment, 1), (invoice.GetProperty("status").GetString(), invoice.GetProperty("customerComment").GetString(), invoice.GetProperty("version").GetInt32()));
        Assert.Equal(JsonValueKind.String, invoice.GetProperty("rejectedOn").ValueKind);
        var job = await GetJobAsync(client, provider, rejected.JobId);
        Assert.Equal("Rejected", job.GetProperty("invoice").GetProperty("status").GetString());
        Assert.Equal("Active", job.GetProperty("status").GetString());
    }

    [Fact]
    public async Task After_Revise_the_Customers_page_sees_the_new_version_the_Pending_Invoice_with_the_new_prices_and_no_answer()
    {
        using var factory = await DatabaseFactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var rejected = await RejectedInvoiceAsync(client, provider);
        Assert.Equal(1, await PublicInvoiceVersionAsync(client, rejected.Token));

        using (var revise = await ReviseInvoiceAsync(client, provider, rejected.Id, 1, EstimateItem("Valve", 40m, "Material", false, 2)))
        {
            Assert.Equal(HttpStatusCode.OK, revise.StatusCode);
        }

        Assert.Equal(2, await PublicInvoiceVersionAsync(client, rejected.Token));
        using var page = await client.GetAsync(PublicInvoiceUrl(rejected.Token));
        Assert.Equal(HttpStatusCode.OK, page.StatusCode);
        var view = await ReadJsonAsync(page);
        Assert.Equal((2, 80m), (view.GetProperty("version").GetInt32(), view.GetProperty("total").GetDecimal()));
        foreach (var name in new[] { "paidOn", "rejectedOn", "customerComment" })
        {
            Assert.Equal(JsonValueKind.Null, view.GetProperty(name).ValueKind);
        }
    }

    [Fact]
    public async Task Revise_after_the_old_link_expired_makes_the_link_work_again_with_the_same_token()
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(clock);
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var rejected = await RejectedInvoiceAsync(client, provider);
        await ChangeInvoiceAsync(factory, rejected.Id, "LinkExpiresAt = DATEADD(day, -8, SYSDATETIMEOFFSET())");

        using var response = await ReviseInvoiceAsync(client, provider, rejected.Id, 1, EstimateItem("Valve", 40m, "Material", true, 2));

        var revised = await AssertOkNoStoreAsync(response);
        Assert.Equal(rejected.Invoice.GetProperty("link").GetString(), revised.GetProperty("link").GetString());
        Assert.Equal(clock.GetUtcNow().AddDays(7), revised.GetProperty("linkExpiresAt").GetDateTimeOffset());
        using var page = await client.GetAsync(PublicInvoiceUrl(rejected.Token));
        Assert.Equal(HttpStatusCode.OK, page.StatusCode);
    }

    [Fact]
    public async Task A_second_Reject_of_an_Invoice_after_Revise_replaces_the_comment_on_the_Providers_read_and_the_Customers_page()
    {
        using var factory = await DatabaseFactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var rejected = await RejectedInvoiceAsync(client, provider);
        using (var revise = await ReviseInvoiceAsync(client, provider, rejected.Id, 1, EstimateItem("Valve", 40m, "Material", true, 2)))
        {
            Assert.Equal(HttpStatusCode.OK, revise.StatusCode);
        }

        using (var again = await client.PostAsJsonAsync($"{PublicInvoiceUrl(rejected.Token)}/reject", new { version = 2, comment = SecondInvoiceComment }))
        {
            Assert.Equal(HttpStatusCode.OK, again.StatusCode);
        }

        using var read = await SendAsync(client, provider, HttpMethod.Get, InvoiceUrl(rejected.Id));
        var invoice = await AssertOkNoStoreAsync(read);
        Assert.Equal(("Rejected", 3, SecondInvoiceComment), (
            invoice.GetProperty("status").GetString(),
            invoice.GetProperty("version").GetInt32(),
            invoice.GetProperty("customerComment").GetString()));
        using var page = await client.GetAsync(PublicInvoiceUrl(rejected.Token));
        Assert.Equal(SecondInvoiceComment, (await ReadJsonAsync(page)).GetProperty("customerComment").GetString());
        Assert.Equal(2, await CountInvoiceEventsAsync(factory, rejected.Id));
    }

    [Fact]
    public async Task Revise_with_the_same_items_is_allowed_and_still_makes_the_Invoice_Pending_with_a_new_version()
    {
        using var factory = await DatabaseFactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var rejected = await RejectedInvoiceAsync(client, provider);

        using var response = await ReviseInvoiceAsync(client, provider, rejected.Id, 1, EstimateItem("Valve", 45m, "Material", false, 2));

        var revised = await AssertOkNoStoreAsync(response);
        Assert.Equal(("Pending", 2, 90m), (revised.GetProperty("status").GetString(), revised.GetProperty("version").GetInt32(), revised.GetProperty("subtotal").GetDecimal()));
    }

    [Fact]
    public async Task Revise_takes_the_tax_from_the_current_Settings()
    {
        using var factory = await DatabaseFactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var rejected = await RejectedInvoiceAsync(client, provider);
        await SetUpTaxAsync(client, provider, 9m);

        using var response = await ReviseInvoiceAsync(client, provider, rejected.Id, 1, EstimateItem("Valve", 40m, "Material", true, 2));

        // 80.00 with 9% = 7.20.
        var revised = await AssertOkNoStoreAsync(response);
        Assert.Equal((9m, 7.20m, 87.20m), (revised.GetProperty("taxRate").GetDecimal(), revised.GetProperty("tax").GetDecimal(), revised.GetProperty("total").GetDecimal()));
    }

    [Theory]
    [InlineData("Pending")]
    [InlineData("Paid")]
    [InlineData("Canceled")]
    public async Task Revise_of_an_Invoice_that_is_not_Rejected_is_400_not_revisable_on_id_and_changes_nothing(string status)
    {
        using var factory = await DatabaseFactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var (jobId, invoiceId) = await DirectInvoiceOfJobAsync(client, provider);
        var version = 0;
        if (status != "Pending")
        {
            await ChangeInvoiceAsync(factory, invoiceId, status == "Paid"
                ? "Status = 'Paid', PaidOn = '2026-12-05', PaidAt = SYSDATETIMEOFFSET(), PaymentMethod = 'Cash', Version = 1"
                : "Status = 'Canceled', Version = 1");
            version = 1;
        }

        var before = await GetOkAsync(client, provider, InvoiceUrl(invoiceId));
        using var response = await ReviseInvoiceAsync(client, provider, invoiceId, version, EstimateItem("Valve", 40m, "Material", true, 2));

        Assert.Equal([("id", ErrorCodes.InvoiceNotRevisable)], await AssertValidationFailedAsync(response));
        Assert.Equal(before.ToString(), (await GetOkAsync(client, provider, InvoiceUrl(invoiceId))).ToString());
        Assert.Equal(0, await CountInvoiceEventsAsync(factory, invoiceId));
        Assert.NotEqual(Guid.Empty, jobId);
    }

    [Fact]
    public async Task A_stale_version_is_409_before_not_revisable_and_before_the_items_are_checked()
    {
        using var factory = await DatabaseFactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var (_, pendingId) = await DirectInvoiceOfJobAsync(client, provider);
        var rejected = await RejectedInvoiceAsync(client, provider);

        using (var pending = await ReviseInvoiceAsync(client, provider, pendingId, 5, EstimateItem("Valve", 40m, "Material", true, 2)))
        {
            await AssertChangedElsewhereAsync(pending);
        }

        using (var stale = await SendAsync(client, provider, HttpMethod.Post, ReviseInvoiceUrl(rejected.Id), new { items = Array.Empty<object>(), version = 0 }))
        {
            await AssertChangedElsewhereAsync(stale);
        }

        Assert.Equal(("Rejected", 1), (
            (await GetOkAsync(client, provider, InvoiceUrl(rejected.Id))).GetProperty("status").GetString(),
            (await GetOkAsync(client, provider, InvoiceUrl(rejected.Id))).GetProperty("version").GetInt32()));
    }

    public static TheoryData<string, string, string> ReviseItemRefusals => new()
    {
        { "no items", "items", ErrorCodes.EstimateItemsRequired },
        { "too many items", "items", ErrorCodes.EstimateTooManyItems },
        { "blank name", "items[0].name", ErrorCodes.EstimateItemNameRequired },
        { "price too high", "items[0].unitPrice", ErrorCodes.EstimateItemPriceOutOfRange },
        { "quantity 0", "items[0].quantity", ErrorCodes.EstimateItemQuantityOutOfRange },
        { "taxable with no rate", "items", ErrorCodes.EstimateTaxRateRequired },
    };

    [Theory]
    [MemberData(nameof(ReviseItemRefusals))]
    public async Task ReviseInvoice_refuses_bad_items_with_the_Edit_codes_and_the_Invoice_stays_Rejected(string refusal, string field, string code)
    {
        using var factory = await DatabaseFactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var rejected = await RejectedInvoiceAsync(client, provider);
        var valve = EstimateItem("Valve", 45m, "Material", true, 2);
        object[] items = refusal switch
        {
            "no items" => [],
            "too many items" => [.. Enumerable.Repeat(valve, 21)],
            "blank name" => [EstimateItem(" ", 45m, "Material", true, 2)],
            "price too high" => [EstimateItem("Valve", 1_000_000m, "Material", true, 2)],
            "quantity 0" => [EstimateItem("Valve", 45m, "Material", true, 0)],
            _ => [valve],
        };
        if (refusal == "taxable with no rate")
        {
            await SetUpTaxAsync(client, provider, 0m);
        }

        using var response = await SendAsync(client, provider, HttpMethod.Post, ReviseInvoiceUrl(rejected.Id), new { items, version = 1 });

        Assert.Equal([(field, code)], await AssertValidationFailedAsync(response));
        var read = await GetOkAsync(client, provider, InvoiceUrl(rejected.Id));
        Assert.Equal(("Rejected", 1, InvoiceComment), (read.GetProperty("status").GetString(), read.GetProperty("version").GetInt32(), read.GetProperty("customerComment").GetString()));
    }

    [Fact]
    public async Task Another_Provider_gets_404_on_Revise_and_without_a_token_it_is_401_and_nothing_changes()
    {
        using var factory = await DatabaseFactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var providerA = await SignUpWithTaxAsync(client);
        var providerB = await SignUpWithTaxAsync(client);
        var rejected = await RejectedInvoiceAsync(client, providerA);
        using (var missing = await SendAsync(client, providerB, HttpMethod.Get, InvoiceUrl(Guid.NewGuid())))
        {
            var missingBody = await AssertNotFoundProblemAsync(missing);

            using var revise = await ReviseInvoiceAsync(client, providerB, rejected.Id, 1, EstimateItem("Valve", 40m, "Material", true, 2));
            Assert.Equal(missingBody, await AssertNotFoundProblemAsync(revise));
            using var unknown = await ReviseInvoiceAsync(client, providerA, Guid.NewGuid(), 1, EstimateItem("Valve", 40m, "Material", true, 2));
            Assert.Equal(missingBody, await AssertNotFoundProblemAsync(unknown));
        }

        using (var anonymous = await client.PostAsJsonAsync(ReviseInvoiceUrl(rejected.Id), new { items = new[] { EstimateItem("Valve", 40m, "Material", true, 2) }, version = 1 }))
        {
            Assert.Equal(HttpStatusCode.Unauthorized, anonymous.StatusCode);
        }

        var read = await GetOkAsync(client, providerA, InvoiceUrl(rejected.Id));
        Assert.Equal(("Rejected", 1), (read.GetProperty("status").GetString(), read.GetProperty("version").GetInt32()));
    }

    [Fact]
    public async Task Cancel_keeps_the_rejection_and_the_comment_and_Move_to_Active_makes_the_Invoice_Pending_with_no_rejection_and_the_link_expired_until_Generate()
    {
        using var factory = await DatabaseFactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var rejected = await RejectedInvoiceAsync(client, provider);

        using (var canceled = await SendAsync(client, provider, HttpMethod.Post, CancelUrl(rejected.JobId), new { version = 0 }))
        {
            Assert.Equal(HttpStatusCode.OK, canceled.StatusCode);
        }

        var whileCanceled = await GetOkAsync(client, provider, InvoiceUrl(rejected.Id));
        Assert.Equal("Canceled", whileCanceled.GetProperty("status").GetString());
        Assert.Equal(JsonValueKind.String, whileCanceled.GetProperty("rejectedOn").ValueKind);
        Assert.Equal(InvoiceComment, await StoredInvoiceCommentAsync(factory, rejected.Id));

        using (var moved = await SendAsync(client, provider, HttpMethod.Post, MoveToActiveUrl(rejected.JobId), new { version = 1 }))
        {
            Assert.Equal(HttpStatusCode.OK, moved.StatusCode);
        }

        var pending = await GetOkAsync(client, provider, InvoiceUrl(rejected.Id));
        Assert.Equal("Pending", pending.GetProperty("status").GetString());
        Assert.Equal((JsonValueKind.Null, JsonValueKind.Null), (pending.GetProperty("rejectedOn").ValueKind, pending.GetProperty("customerComment").ValueKind));
        Assert.Null(await StoredInvoiceCommentAsync(factory, rejected.Id));
        using (var page = await client.GetAsync(PublicInvoiceUrl(rejected.Token)))
        {
            Assert.Equal(HttpStatusCode.NotFound, page.StatusCode);
        }

        await GenerateInvoiceLinkAsync(client, provider, rejected.Id);
        using var reopened = await client.GetAsync(PublicInvoiceUrl(rejected.Token));
        Assert.Equal(HttpStatusCode.OK, reopened.StatusCode);
    }

    [Fact]
    public async Task A_revised_Invoice_can_be_Paid_in_cash_with_the_kept_comment_and_the_Job_is_Completed_and_the_comment_is_no_longer_shown()
    {
        using var factory = await DatabaseFactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var rejected = await RejectedInvoiceAsync(client, provider);
        using (var revise = await ReviseInvoiceAsync(client, provider, rejected.Id, 1, EstimateItem("Valve", 40m, "Material", true, 2)))
        {
            Assert.Equal(HttpStatusCode.OK, revise.StatusCode);
        }

        // The comment stays stored after the Revise, so the row that becomes Paid has a comment and no RejectedOn: CK_Invoices_Rejection allows it.
        using var paid = await SendAsync(client, provider, HttpMethod.Post, $"{InvoiceUrl(rejected.Id)}/paid-in-cash", new { version = 2 });

        var invoice = await AssertOkNoStoreAsync(paid);
        Assert.Equal(("Paid", "Cash", 3), (invoice.GetProperty("status").GetString(), invoice.GetProperty("paymentMethod").GetString(), invoice.GetProperty("version").GetInt32()));
        Assert.Equal((JsonValueKind.Null, JsonValueKind.Null), (invoice.GetProperty("rejectedOn").ValueKind, invoice.GetProperty("customerComment").ValueKind));
        Assert.Equal(InvoiceComment, await StoredInvoiceCommentAsync(factory, rejected.Id));
        var job = await GetJobAsync(client, provider, rejected.JobId);
        Assert.Equal(("Completed", "Paid"), (job.GetProperty("status").GetString(), job.GetProperty("invoice").GetProperty("status").GetString()));
    }

    [Fact]
    public async Task Edit_and_Delete_of_a_Rejected_Invoice_are_400_not_pending_and_change_nothing()
    {
        using var factory = await DatabaseFactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var rejected = await RejectedInvoiceAsync(client, provider);

        using (var edit = await SendAsync(client, provider, HttpMethod.Put, InvoiceUrl(rejected.Id), ValidEstimateBodyWithVersion(1)))
        {
            Assert.Equal([("id", ErrorCodes.InvoiceNotPending)], await AssertValidationFailedAsync(edit));
        }

        using (var delete = await SendAsync(client, provider, HttpMethod.Delete, InvoiceDeleteUrl(rejected.Id, 1)))
        {
            Assert.Equal([("id", ErrorCodes.InvoiceNotPending)], await AssertValidationFailedAsync(delete));
        }

        var read = await GetOkAsync(client, provider, InvoiceUrl(rejected.Id));
        Assert.Equal(("Rejected", 1), (read.GetProperty("status").GetString(), read.GetProperty("version").GetInt32()));
    }

    [Fact]
    public async Task DeleteInvoice_of_an_Invoice_that_was_rejected_and_revised_is_204_and_its_events_go_with_it()
    {
        using var factory = await DatabaseFactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var rejected = await RejectedInvoiceAsync(client, provider);
        using (var revise = await ReviseInvoiceAsync(client, provider, rejected.Id, 1, EstimateItem("Valve", 40m, "Material", true, 2)))
        {
            Assert.Equal(HttpStatusCode.OK, revise.StatusCode);
        }

        Assert.Equal(1, await CountInvoiceEventsAsync(factory, rejected.Id));
        using (var delete = await SendAsync(client, provider, HttpMethod.Delete, InvoiceDeleteUrl(rejected.Id, 2)))
        {
            Assert.Equal(HttpStatusCode.NoContent, delete.StatusCode);
        }

        using (var gone = await SendAsync(client, provider, HttpMethod.Get, InvoiceUrl(rejected.Id)))
        {
            await AssertNotFoundProblemAsync(gone);
        }

        Assert.Equal(0, await CountInvoiceEventsAsync(factory, rejected.Id));
        Assert.Equal(JsonValueKind.Null, (await GetJobAsync(client, provider, rejected.JobId)).GetProperty("invoice").ValueKind);
    }

    [Fact]
    public async Task DeleteInvoice_of_a_rejected_Invoice_that_was_canceled_and_moved_back_to_Active_is_204_and_its_events_go_with_it()
    {
        using var factory = await DatabaseFactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var rejected = await RejectedInvoiceAsync(client, provider);
        using (var canceled = await SendAsync(client, provider, HttpMethod.Post, CancelUrl(rejected.JobId), new { version = 0 }))
        {
            Assert.Equal(HttpStatusCode.OK, canceled.StatusCode);
        }

        using (var moved = await SendAsync(client, provider, HttpMethod.Post, MoveToActiveUrl(rejected.JobId), new { version = 1 }))
        {
            Assert.Equal(HttpStatusCode.OK, moved.StatusCode);
        }

        var pending = await GetOkAsync(client, provider, InvoiceUrl(rejected.Id));
        Assert.Equal(("Pending", 3), (pending.GetProperty("status").GetString(), pending.GetProperty("version").GetInt32()));
        Assert.Equal(1, await CountInvoiceEventsAsync(factory, rejected.Id));

        using (var delete = await SendAsync(client, provider, HttpMethod.Delete, InvoiceDeleteUrl(rejected.Id, 3)))
        {
            Assert.Equal(HttpStatusCode.NoContent, delete.StatusCode);
        }

        Assert.Equal(0, await CountInvoiceEventsAsync(factory, rejected.Id));
        Assert.Equal(JsonValueKind.Null, (await GetJobAsync(client, provider, rejected.JobId)).GetProperty("invoice").ValueKind);
    }

    [Fact]
    public async Task Deleting_the_Job_of_a_rejected_and_revised_Invoice_deletes_the_Invoice_and_its_events()
    {
        using var factory = await DatabaseFactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var rejected = await RejectedInvoiceAsync(client, provider);
        using (var revise = await ReviseInvoiceAsync(client, provider, rejected.Id, 1, EstimateItem("Valve", 40m, "Material", true, 2)))
        {
            Assert.Equal(HttpStatusCode.OK, revise.StatusCode);
        }

        using (var delete = await SendAsync(client, provider, HttpMethod.Delete, JobUrl(rejected.JobId)))
        {
            Assert.Equal(HttpStatusCode.NoContent, delete.StatusCode);
        }

        Assert.Equal(0, await CountInvoiceEventsAsync(factory, rejected.Id));
        using var gone = await SendAsync(client, provider, HttpMethod.Get, InvoiceUrl(rejected.Id));
        await AssertNotFoundProblemAsync(gone);
    }

    [Theory]
    [InlineData("""{"items":[{"name":"Valve","unitPrice":45,"type":"Material","taxable":true,"quantity":1}]}""")]
    [InlineData("""{"items":[{"name":"Valve","unitPrice":45,"type":"Material","taxable":true,"quantity":1}],"version":"1"}""")]
    [InlineData("null")]
    public async Task ReviseInvoice_without_a_number_version_is_unreadable_and_changes_nothing(string body)
    {
        using var factory = await DatabaseFactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var rejected = await RejectedInvoiceAsync(client, provider);
        using var request = new HttpRequestMessage(HttpMethod.Post, ReviseInvoiceUrl(rejected.Id)) { Content = new StringContent(body, Encoding.UTF8, "application/json") };
        request.Headers.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", provider.AccessToken);

        using var response = await client.SendAsync(request);

        await AssertUnreadableBodyAsync(response);
        var read = await GetOkAsync(client, provider, InvoiceUrl(rejected.Id));
        Assert.Equal(rejected.Invoice.ToString(), read.ToString());
    }

    [Fact]
    public void ReviseInvoice_has_the_request_size_limit_of_the_edit()
    {
        // The test server does not enforce the limit (Kestrel does), so the limit is checked as endpoint metadata.
        using var factory = ApiFactory.Shared();
        var endpoint = factory.Services.GetRequiredService<EndpointDataSource>().Endpoints
            .OfType<RouteEndpoint>()
            .Single(candidate => candidate.RoutePattern.RawText == "api/invoices/{id:guid}/revise");

        Assert.Equal(64 * 1024, endpoint.Metadata.GetMetadata<IRequestSizeLimitMetadata>()!.MaxRequestBodySize);
    }

    private static string ReviseInvoiceUrl(Guid invoiceId) => $"{InvoiceUrl(invoiceId)}/revise";

    private static string PublicInvoiceUrl(string token) => $"/api/public/invoices/{token}";

    private static Task<HttpResponseMessage> ReviseInvoiceAsync(HttpClient client, SignedUpProvider provider, Guid invoiceId, int version, params object[] items) =>
        SendAsync(client, provider, HttpMethod.Post, ReviseInvoiceUrl(invoiceId), new { items, version });

    /// <summary>Makes an Invoice with its link and has the Customer reject it from the link; it is Rejected at version 1.</summary>
    private static async Task<RejectedInvoice> RejectedInvoiceAsync(HttpClient client, SignedUpProvider provider)
    {
        var (jobId, id) = await DirectInvoiceOfJobAsync(client, provider);
        var link = await GenerateInvoiceLinkAsync(client, provider, id);
        var token = new Uri(link.GetProperty("link").GetString()!).Segments[^1];
        using (var reject = await client.PostAsJsonAsync($"{PublicInvoiceUrl(token)}/reject", new { version = 0, comment = InvoiceComment }))
        {
            Assert.Equal(HttpStatusCode.OK, reject.StatusCode);
        }

        var invoice = await GetOkAsync(client, provider, InvoiceUrl(id));
        Assert.Equal(("Rejected", 1, InvoiceComment), (
            invoice.GetProperty("status").GetString(),
            invoice.GetProperty("version").GetInt32(),
            invoice.GetProperty("customerComment").GetString()));
        return new RejectedInvoice(jobId, id, token, invoice);
    }

    private static async Task<int> PublicInvoiceVersionAsync(HttpClient client, string token)
    {
        using var response = await client.GetAsync($"{PublicInvoiceUrl(token)}/version");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return (await ReadJsonAsync(response)).GetProperty("version").GetInt32();
    }

    private static async Task<string?> StoredInvoiceCommentAsync(ApiFactory factory, Guid invoiceId)
    {
        await using var scope = factory.Services.CreateAsyncScope();
        return await scope.ServiceProvider.GetRequiredService<AppDbContext>().Database
            .SqlQuery<string?>($"SELECT CustomerComment AS [Value] FROM Invoices WHERE Id = {invoiceId}")
            .SingleAsync();
    }

    private static async Task<int> CountInvoiceEventsAsync(ApiFactory factory, Guid invoiceId)
    {
        await using var scope = factory.Services.CreateAsyncScope();
        return await scope.ServiceProvider.GetRequiredService<AppDbContext>().Database
            .SqlQuery<int>($"SELECT COUNT(*) AS [Value] FROM InvoiceEvents WHERE InvoiceId = {invoiceId}")
            .SingleAsync();
    }

    private sealed record RejectedInvoice(Guid JobId, Guid Id, string Token, JsonElement Invoice);
}