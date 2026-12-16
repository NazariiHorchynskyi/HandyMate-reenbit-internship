using System.Net;
using System.Text.Json;

using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

using ServiceProvider.Api.Errors;
using ServiceProvider.Api.Tests.TestSupport;
using ServiceProvider.Infrastructure.Persistence;

namespace ServiceProvider.Api.Tests.Controllers;

/// <summary>
/// Edit and delete a Pending Invoice and add it again from the approved Estimate (Stories 5.7 and 5.8, Design Note 5.7/5.8-T1),
/// through real HTTP and SQL Server: <c>PUT /api/invoices/{id}</c> (the create's item rules, the tax from the current Settings,
/// the number, day and link kept, <c>version</c> + 1), <c>DELETE /api/invoices/{id}?version=N</c> (the number never used again,
/// the Job's Invoice gone, the Estimate's lock let go) and <c>POST /api/jobs/{jobId}/invoices/from-estimate</c> (the Estimate's
/// items and tax, the next number, today), the refusals, the races and the isolation between Providers.
/// </summary>
public sealed partial class JobsControllerTests
{
    private static readonly string[] EditedItems = ["Labor|2", "Valve|1"];

    // What an Edit keeps: the id, the number, the day, the Job, the Customer copies and the link.
    private static readonly string[] KeptNames = ["id", "number", "createdOn", "jobId", "customerName", "customerPhone", "address", "link", "linkExpiresAt"];

    // ---- Edit -------------------------------------------------------------------------------------------------------------

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task EditInvoice_replaces_the_items_works_out_the_totals_raises_the_version_and_keeps_the_number_day_and_link(bool fromEstimate)
    {
        using var factory = await DatabaseFactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var (_, invoiceId) = fromEstimate ? await ApprovedInvoiceOfJobAsync(client, provider) : await DirectInvoiceOfJobAsync(client, provider);
        var before = await GenerateInvoiceLinkAsync(client, provider, invoiceId);

        using var response = await SendAsync(client, provider, HttpMethod.Put, InvoiceUrl(invoiceId), EditBody(version: 0));

        var edited = await AssertOkNoStoreAsync(response);
        Assert.Equal(EditedItems, NamesAndQuantities(edited));

        // 161.00 + 45.00; the tax is 8.25% of the Taxable 45.00 = 3.7125, rounded half-up to 3.71.
        Assert.Equal(
            ("Sales tax", 8.25m, 206.00m, 3.71m, 209.71m, 1, "Pending"),
            (edited.GetProperty("taxName").GetString(), edited.GetProperty("taxRate").GetDecimal(), edited.GetProperty("subtotal").GetDecimal(),
                edited.GetProperty("tax").GetDecimal(), edited.GetProperty("total").GetDecimal(), edited.GetProperty("version").GetInt32(), edited.GetProperty("status").GetString()));
        Assert.Equal(KeptOf(before), KeptOf(edited));
        Assert.Equal(edited.ToString(), (await GetOkAsync(client, provider, InvoiceUrl(invoiceId))).ToString());
        Assert.Equal(2, await CountInvoiceLineItemsAsync(factory, provider));
    }

    [Fact]
    public async Task EditInvoice_takes_the_tax_from_the_current_Settings_and_a_Paid_Invoice_keeps_its_rate()
    {
        using var factory = await DatabaseFactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var (_, pendingId) = await DirectInvoiceOfJobAsync(client, provider);
        var (paidJobId, paidId) = await DirectInvoiceOfJobAsync(client, provider);
        await CompleteJobAsync(provider, paidJobId);
        await ChangeInvoiceAsync(factory, paidId, "Status = 'Paid'");
        await SetUpTaxAsync(client, provider, 9m);

        using (var edited = await SendAsync(client, provider, HttpMethod.Put, InvoiceUrl(pendingId), ValidEstimateBodyWithVersion(0)))
        {
            // 90.00 with 9% = 8.10.
            var invoice = await AssertOkNoStoreAsync(edited);
            Assert.Equal(
                (9m, 8.10m, 98.10m),
                (invoice.GetProperty("taxRate").GetDecimal(), invoice.GetProperty("tax").GetDecimal(), invoice.GetProperty("total").GetDecimal()));
        }

        using (var refused = await SendAsync(client, provider, HttpMethod.Put, InvoiceUrl(paidId), ValidEstimateBodyWithVersion(0)))
        {
            Assert.Equal([("id", ErrorCodes.InvoiceNotPending)], await AssertValidationFailedAsync(refused));
        }

        Assert.Equal(8.25m, (await GetOkAsync(client, provider, InvoiceUrl(paidId))).GetProperty("taxRate").GetDecimal());
    }

    public static TheoryData<string, string, string> EditItemRefusals => new()
    {
        { "no items", "items", ErrorCodes.EstimateItemsRequired },
        { "too many items", "items", ErrorCodes.EstimateTooManyItems },
        { "blank name", "items[0].name", ErrorCodes.EstimateItemNameRequired },
        { "price too high", "items[0].unitPrice", ErrorCodes.EstimateItemPriceOutOfRange },
        { "quantity 0", "items[0].quantity", ErrorCodes.EstimateItemQuantityOutOfRange },
        { "taxable with no rate", "items", ErrorCodes.EstimateTaxRateRequired },
    };

    [Theory]
    [MemberData(nameof(EditItemRefusals))]
    public async Task EditInvoice_refuses_bad_items_with_the_create_codes_and_changes_nothing(string refusal, string field, string code)
    {
        using var factory = await DatabaseFactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var (_, invoiceId) = await DirectInvoiceOfJobAsync(client, provider);
        var before = await GetOkAsync(client, provider, InvoiceUrl(invoiceId));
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

        using var response = await SendAsync(client, provider, HttpMethod.Put, InvoiceUrl(invoiceId), new { items, version = 0 });

        Assert.Equal([(field, code)], await AssertValidationFailedAsync(response));
        Assert.Equal(before.ToString(), (await GetOkAsync(client, provider, InvoiceUrl(invoiceId))).ToString());
    }

    [Fact]
    public async Task EditInvoice_with_an_older_version_returns_409_and_changes_nothing()
    {
        using var factory = await DatabaseFactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var (_, invoiceId) = await DirectInvoiceOfJobAsync(client, provider);
        using (var first = await SendAsync(client, provider, HttpMethod.Put, InvoiceUrl(invoiceId), EditBody(version: 0)))
        {
            Assert.Equal(HttpStatusCode.OK, first.StatusCode);
        }

        var before = await GetOkAsync(client, provider, InvoiceUrl(invoiceId));

        using var stale = await SendAsync(client, provider, HttpMethod.Put, InvoiceUrl(invoiceId), ValidEstimateBodyWithVersion(0));

        await AssertChangedElsewhereAsync(stale);
        Assert.Equal(before.ToString(), (await GetOkAsync(client, provider, InvoiceUrl(invoiceId))).ToString());
    }

    [Theory]
    [InlineData("Rejected")]
    [InlineData("Paid")]
    [InlineData("Canceled")]
    public async Task EditInvoice_and_DeleteInvoice_of_an_Invoice_that_is_not_Pending_are_refused_on_id_and_change_nothing(string status)
    {
        using var factory = await DatabaseFactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var (jobId, invoiceId) = await DirectInvoiceOfJobAsync(client, provider);
        var version = await MakeInvoiceStatusAsync(factory, client, provider, jobId, invoiceId, status);
        var before = await GetOkAsync(client, provider, InvoiceUrl(invoiceId));

        using (var edit = await SendAsync(client, provider, HttpMethod.Put, InvoiceUrl(invoiceId), EditBody(version)))
        {
            Assert.Equal([("id", ErrorCodes.InvoiceNotPending)], await AssertValidationFailedAsync(edit));
        }

        using (var delete = await SendAsync(client, provider, HttpMethod.Delete, InvoiceDeleteUrl(invoiceId, version)))
        {
            Assert.Equal([("id", ErrorCodes.InvoiceNotPending)], await AssertValidationFailedAsync(delete));
        }

        Assert.Equal(before.ToString(), (await GetOkAsync(client, provider, InvoiceUrl(invoiceId))).ToString());
        Assert.Equal(1, await CountInvoicesAsync(factory, provider));
    }

    // ---- Delete -----------------------------------------------------------------------------------------------------------

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task DeleteInvoice_returns_204_removes_the_Line_items_frees_the_Job_and_the_next_Invoice_is_I_0002(bool fromEstimate)
    {
        using var factory = await DatabaseFactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var (jobId, invoiceId) = fromEstimate ? await ApprovedInvoiceOfJobAsync(client, provider) : await DirectInvoiceOfJobAsync(client, provider);
        await GenerateInvoiceLinkAsync(client, provider, invoiceId);

        using (var response = await SendAsync(client, provider, HttpMethod.Delete, InvoiceDeleteUrl(invoiceId, 0)))
        {
            Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        }

        using (var gone = await SendAsync(client, provider, HttpMethod.Get, InvoiceUrl(invoiceId)))
        {
            await AssertNotFoundProblemAsync(gone);
        }

        Assert.Equal(JsonValueKind.Null, (await GetJobAsync(client, provider, jobId)).GetProperty("invoice").ValueKind);
        Assert.Equal((0, 0), (await CountInvoicesAsync(factory, provider), await CountInvoiceLineItemsAsync(factory, provider)));
        Assert.Equal(1, (await LastNumbersAsync(factory, provider)).LastInvoiceNumber);

        // The number of the deleted Invoice is never used again.
        var (_, next) = await CreateDirectInvoiceAsync(client, provider);
        Assert.Equal("I-0002", next.GetProperty("number").GetString());
    }

    [Fact]
    public async Task DeleteInvoice_with_an_older_version_returns_409_and_a_deleted_one_returns_404()
    {
        using var factory = await DatabaseFactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var (_, invoiceId) = await DirectInvoiceOfJobAsync(client, provider);
        using (var edited = await SendAsync(client, provider, HttpMethod.Put, InvoiceUrl(invoiceId), EditBody(version: 0)))
        {
            Assert.Equal(HttpStatusCode.OK, edited.StatusCode);
        }

        using (var stale = await SendAsync(client, provider, HttpMethod.Delete, InvoiceDeleteUrl(invoiceId, 0)))
        {
            await AssertChangedElsewhereAsync(stale);
        }

        Assert.Equal(1, await CountInvoicesAsync(factory, provider));

        using (var deleted = await SendAsync(client, provider, HttpMethod.Delete, InvoiceDeleteUrl(invoiceId, 1)))
        {
            Assert.Equal(HttpStatusCode.NoContent, deleted.StatusCode);
        }

        using var again = await SendAsync(client, provider, HttpMethod.Delete, InvoiceDeleteUrl(invoiceId, 1));
        await AssertNotFoundProblemAsync(again);
    }

    // A second device changes the Invoice between this DELETE's load and its save: another delete meets the goal, so this one is
    // 204 too; an edit wins, so this one is 409 and the edited Invoice stays.
    [Fact]
    public async Task A_DeleteInvoice_that_loses_the_race_to_another_delete_is_204_and_one_that_loses_to_an_edit_is_409()
    {
        var races = new JobRaces();
        using var factory = await RacingDocumentsFactoryAsync(races);
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var (_, deletedId) = await DirectInvoiceOfJobAsync(client, provider);
        var (_, editedId) = await DirectInvoiceOfJobAsync(client, provider);

        races.BeforeSave = () => DeleteInvoiceOkAsync(client, provider, deletedId, version: 0);
        using (var lost = await SendAsync(client, provider, HttpMethod.Delete, InvoiceDeleteUrl(deletedId, 0)))
        {
            Assert.Equal(HttpStatusCode.NoContent, lost.StatusCode);
        }

        races.BeforeSave = async () =>
        {
            using var edited = await SendAsync(client, provider, HttpMethod.Put, InvoiceUrl(editedId), EditBody(version: 0));
            Assert.Equal(HttpStatusCode.OK, edited.StatusCode);
        };
        using (var conflict = await SendAsync(client, provider, HttpMethod.Delete, InvoiceDeleteUrl(editedId, 0)))
        {
            await AssertChangedElsewhereAsync(conflict);
        }

        Assert.Equal(1, await CountInvoicesAsync(factory, provider));
        Assert.Equal(1, (await GetOkAsync(client, provider, InvoiceUrl(editedId))).GetProperty("version").GetInt32());
    }

    // A second device changes the Invoice or its Job between this PUT's load and its save: the PUT loses with 409 and the other
    // change stays (an edit, Cancel job), or the Invoice is gone (a delete).
    [Theory]
    [InlineData("edit")]
    [InlineData("cancel")]
    [InlineData("delete")]
    public async Task An_EditInvoice_that_loses_the_race_to_another_change_is_409_and_keeps_the_other_change(string change)
    {
        var races = new JobRaces();
        using var factory = await RacingDocumentsFactoryAsync(races);
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var (jobId, invoiceId) = await DirectInvoiceOfJobAsync(client, provider);
        races.BeforeSave = change switch
        {
            "edit" => async () =>
            {
                using var edited = await SendAsync(client, provider, HttpMethod.Put, InvoiceUrl(invoiceId), EditBody(version: 0));
                Assert.Equal(HttpStatusCode.OK, edited.StatusCode);
            }
            ,
            "cancel" => async () =>
            {
                using var canceled = await SendAsync(client, provider, HttpMethod.Post, CancelUrl(jobId), new { version = 0 });
                Assert.Equal(HttpStatusCode.OK, canceled.StatusCode);
            }
            ,
            _ => () => DeleteInvoiceOkAsync(client, provider, invoiceId, version: 0),
        };

        using var response = await SendAsync(client, provider, HttpMethod.Put, InvoiceUrl(invoiceId), ValidEstimateBodyWithVersion(0));

        await AssertChangedElsewhereAsync(response);
        using var read = await SendAsync(client, provider, HttpMethod.Get, InvoiceUrl(invoiceId));
        if (change == "delete")
        {
            await AssertNotFoundProblemAsync(read);
            Assert.Equal(0, await CountInvoiceLineItemsAsync(factory, provider));
            return;
        }

        var invoice = await AssertOkNoStoreAsync(read);
        Assert.Equal(
            change == "edit" ? ("Pending", 1) : ("Canceled", 1),
            (invoice.GetProperty("status").GetString(), invoice.GetProperty("version").GetInt32()));
        Assert.Equal(change == "edit" ? EditedItems : ["Valve|2"], NamesAndQuantities(invoice));
    }

    [Theory]
    [InlineData("missing")]
    [InlineData("text")]
    public async Task EditInvoice_with_a_missing_or_text_version_is_unreadable_and_changes_nothing(string version)
    {
        using var factory = await DatabaseFactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var (_, invoiceId) = await DirectInvoiceOfJobAsync(client, provider);
        var before = await GetOkAsync(client, provider, InvoiceUrl(invoiceId));
        var items = new[] { EstimateItem("Labor", 80.5m, "Service", false, 2) };
        object body = version == "missing" ? new { items } : new { items, version = "0" };

        using var response = await SendAsync(client, provider, HttpMethod.Put, InvoiceUrl(invoiceId), body);

        await AssertUnreadableBodyAsync(response);
        Assert.Equal(before.ToString(), (await GetOkAsync(client, provider, InvoiceUrl(invoiceId))).ToString());
    }

    [Theory]
    [InlineData("")]
    [InlineData("?version=abc")]
    [InlineData("?version=")]
    public async Task DeleteInvoice_with_a_missing_or_non_numeric_version_is_unreadable_and_deletes_nothing(string query)
    {
        using var factory = await DatabaseFactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var (_, invoiceId) = await DirectInvoiceOfJobAsync(client, provider);
        var before = await GetOkAsync(client, provider, InvoiceUrl(invoiceId));

        using var response = await SendAsync(client, provider, HttpMethod.Delete, InvoiceUrl(invoiceId) + query);

        await AssertUnreadableBodyAsync(response);
        Assert.Equal(before.ToString(), (await GetOkAsync(client, provider, InvoiceUrl(invoiceId))).ToString());
    }

    // ---- The Estimate after a delete ---------------------------------------------------------------------------------------

    [Fact]
    public async Task After_the_delete_a_Pending_Estimate_can_be_edited_and_deleted_again()
    {
        using var factory = await DatabaseFactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var (jobId, estimateId, invoiceId) = await ReactivatedJobAsync(client, provider);

        // Approved 1, Canceled 2, back to Draft 3; the Invoice: Canceled 1, Pending 2.
        using (var locked = await SendAsync(client, provider, HttpMethod.Put, EstimateUrl(estimateId), ValidEstimateBodyWithVersion(3)))
        {
            Assert.Equal([("id", ErrorCodes.EstimateInvoiced)], await AssertValidationFailedAsync(locked));
        }

        await DeleteInvoiceOkAsync(client, provider, invoiceId, version: 2);

        Assert.False((await GetOkAsync(client, provider, EstimateUrl(estimateId))).GetProperty("hasInvoice").GetBoolean());
        using (var edited = await SendAsync(client, provider, HttpMethod.Put, EstimateUrl(estimateId), ValidEstimateBodyWithVersion(3)))
        {
            Assert.Equal(HttpStatusCode.OK, edited.StatusCode);
        }

        using (var deleted = await SendAsync(client, provider, HttpMethod.Delete, $"{EstimateUrl(estimateId)}?version=4"))
        {
            Assert.Equal(HttpStatusCode.NoContent, deleted.StatusCode);
        }

        Assert.Equal(JsonValueKind.Null, (await GetJobAsync(client, provider, jobId)).GetProperty("estimate").ValueKind);
    }

    [Fact]
    public async Task After_the_delete_a_Rejected_Estimate_can_be_revised()
    {
        using var factory = await DatabaseFactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var (_, estimateId, invoiceId) = await ReactivatedJobAsync(client, provider);
        var link = (await GenerateLinkAsync(client, provider, estimateId)).GetProperty("link").GetString()!;
        using (var rejected = await AnswerFromLinkAsync(client, link[(link.LastIndexOf('/') + 1)..], RejectRoute, version: 3))
        {
            Assert.Equal(HttpStatusCode.OK, rejected.StatusCode);
        }

        using (var locked = await SendAsync(client, provider, HttpMethod.Post, ReviseUrl(estimateId), ValidEstimateBodyWithVersion(4)))
        {
            Assert.Equal([("id", ErrorCodes.EstimateInvoiced)], await AssertValidationFailedAsync(locked));
        }

        await DeleteInvoiceOkAsync(client, provider, invoiceId, version: 2);

        using var revised = await SendAsync(client, provider, HttpMethod.Post, ReviseUrl(estimateId), ValidEstimateBodyWithVersion(4));
        Assert.Equal("Draft", (await AssertOkNoStoreAsync(revised)).GetProperty("status").GetString());
    }

    [Fact]
    public async Task After_the_delete_an_Approved_Estimate_stays_locked()
    {
        using var factory = await DatabaseFactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var (jobId, invoiceId) = await ApprovedInvoiceOfJobAsync(client, provider);
        var estimateId = (await GetJobAsync(client, provider, jobId)).GetProperty("estimate").GetProperty("id").GetGuid();

        await DeleteInvoiceOkAsync(client, provider, invoiceId, version: 0);

        using (var edit = await SendAsync(client, provider, HttpMethod.Put, EstimateUrl(estimateId), ValidEstimateBodyWithVersion(1)))
        {
            Assert.Equal([("id", ErrorCodes.EstimateNotDraft)], await AssertValidationFailedAsync(edit));
        }

        using (var delete = await SendAsync(client, provider, HttpMethod.Delete, $"{EstimateUrl(estimateId)}?version=1"))
        {
            Assert.Equal([("id", ErrorCodes.EstimateNotDraft)], await AssertValidationFailedAsync(delete));
        }

        Assert.Equal("Approved", (await GetOkAsync(client, provider, EstimateUrl(estimateId))).GetProperty("status").GetString());
    }

    // ---- Add again --------------------------------------------------------------------------------------------------------

    [Fact]
    public async Task AddAgain_makes_a_Pending_Invoice_today_with_the_Estimates_items_and_tax_and_the_next_number()
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(clock);
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var (jobId, invoiceId) = await ApprovedInvoiceOfJobAsync(client, provider);
        var estimateId = (await GetJobAsync(client, provider, jobId)).GetProperty("estimate").GetProperty("id").GetGuid();
        await DeleteInvoiceOkAsync(client, provider, invoiceId, version: 0);

        // Approved three days ago, and the Settings changed since: the new Invoice keeps the Estimate's tax and is dated today.
        await RunSqlAsync(factory, $"UPDATE Estimates SET ApprovedOn = DATEADD(day, -3, ApprovedOn) WHERE Id = {estimateId}");
        await SetUpTaxAsync(client, provider, 9m);
        var estimate = await GetOkAsync(client, provider, EstimateUrl(estimateId));

        using var response = await SendAsync(client, provider, HttpMethod.Post, FromEstimateUrl(jobId));

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        Assert.True(response.Headers.CacheControl?.NoStore);
        var invoice = await ReadJsonAsync(response);
        var id = invoice.GetProperty("id").GetGuid();
        Assert.Equal($"/api/invoices/{id}", response.Headers.Location?.AbsolutePath);
        Assert.Equal(
            ("I-0002", "Pending", 0, Day(0, clock), jobId),
            (invoice.GetProperty("number").GetString(), invoice.GetProperty("status").GetString(), invoice.GetProperty("version").GetInt32(),
                invoice.GetProperty("createdOn").GetString(), invoice.GetProperty("jobId").GetGuid()));
        Assert.Equal(ItemsOf(estimate), ItemsOf(invoice));
        Assert.Equal(
            ("Sales tax", 8.25m, 90.00m, 7.43m, 97.43m),
            (invoice.GetProperty("taxName").GetString(), invoice.GetProperty("taxRate").GetDecimal(), invoice.GetProperty("subtotal").GetDecimal(),
                invoice.GetProperty("tax").GetDecimal(), invoice.GetProperty("total").GetDecimal()));
        Assert.Equal(invoice.ToString(), (await GetOkAsync(client, provider, InvoiceUrl(id))).ToString());

        var job = await GetJobAsync(client, provider, jobId);
        Assert.Equal(id, job.GetProperty("invoice").GetProperty("id").GetGuid());
        Assert.Equal("Approved", job.GetProperty("estimate").GetProperty("status").GetString());
        Assert.Equal("Approved", (await GetOkAsync(client, provider, EstimateUrl(estimateId))).GetProperty("status").GetString());
    }

    public static TheoryData<string> AddAgainRefusals => new() { "no estimate", "pending estimate", "rejected estimate", "has an invoice", "canceled", "completed" };

    [Theory]
    [MemberData(nameof(AddAgainRefusals))]
    public async Task AddAgain_is_refused_with_its_code_saves_nothing_and_uses_no_number(string refusal)
    {
        using var factory = await DatabaseFactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        Guid jobId;
        switch (refusal)
        {
            case "no estimate":
                jobId = (await CreateJobWithVisitsAsync(client, provider, Visit(Day(1), "09:00:00", "10:00:00", "Inspect the leak"))).GetProperty("id").GetGuid();
                break;
            case "pending estimate":
                (jobId, _, _) = await LinkedEstimateAsync(client, provider, ValidEstimateBody());
                break;
            case "rejected estimate":
                string token;
                (jobId, _, token) = await LinkedEstimateAsync(client, provider, ValidEstimateBody());
                using (var rejected = await AnswerFromLinkAsync(client, token, RejectRoute, version: 0))
                {
                    Assert.Equal(HttpStatusCode.OK, rejected.StatusCode);
                }

                break;
            case "has an invoice":
                (jobId, _) = await ApprovedInvoiceOfJobAsync(client, provider);
                break;
            default:
                // An Approved Estimate whose Invoice is gone (past the API), then the Job Canceled or Completed.
                Guid invoiceId;
                (jobId, invoiceId) = await ApprovedInvoiceOfJobAsync(client, provider);
                await RunSqlAsync(factory, $"DELETE FROM InvoiceLineItems WHERE InvoiceId = {invoiceId}; DELETE FROM Invoices WHERE Id = {invoiceId}");
                if (refusal == "canceled")
                {
                    using var canceled = await SendAsync(client, provider, HttpMethod.Post, CancelUrl(jobId), new { version = 0 });
                    Assert.Equal(HttpStatusCode.OK, canceled.StatusCode);
                }
                else
                {
                    await CompleteJobAsync(provider, jobId);
                }

                break;
        }

        var invoicesBefore = await CountInvoicesAsync(factory, provider);
        var numbersBefore = await LastNumbersAsync(factory, provider);

        using var response = await SendAsync(client, provider, HttpMethod.Post, FromEstimateUrl(jobId));

        switch (refusal)
        {
            case "has an invoice":
                await AssertInvoiceAlreadyExistsAsync(response);
                break;
            case "canceled":
                Assert.Equal([("jobId", ErrorCodes.JobLocked)], await AssertValidationFailedAsync(response));
                break;
            case "completed":
                Assert.Equal([("jobId", ErrorCodes.JobCompletedLocked)], await AssertValidationFailedAsync(response));
                break;
            default:
                Assert.Equal([("jobId", ErrorCodes.InvoiceEstimateNotApproved)], await AssertValidationFailedAsync(response));
                break;
        }

        Assert.Equal(invoicesBefore, await CountInvoicesAsync(factory, provider));
        Assert.Equal(numbersBefore, await LastNumbersAsync(factory, provider));
    }

    [Fact]
    public async Task Two_AddAgain_calls_at_the_same_moment_make_one_Invoice_and_the_second_is_409()
    {
        var races = new JobRaces();
        using var factory = await RacingDocumentsFactoryAsync(races);
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var (jobId, invoiceId) = await ApprovedInvoiceOfJobAsync(client, provider);
        await DeleteInvoiceOkAsync(client, provider, invoiceId, version: 0);
        races.BeforeSave = async () =>
        {
            using var first = await SendAsync(client, provider, HttpMethod.Post, FromEstimateUrl(jobId));
            Assert.Equal(HttpStatusCode.Created, first.StatusCode);
        };

        using var second = await SendAsync(client, provider, HttpMethod.Post, FromEstimateUrl(jobId));

        await AssertInvoiceAlreadyExistsAsync(second);
        Assert.Equal(1, await CountInvoicesAsync(factory, provider));
        Assert.Equal(2, (await LastNumbersAsync(factory, provider)).LastInvoiceNumber);
    }

    // Another device cancels, completes or edits the Job between Add again's read and its save: the save checks the Job's version,
    // so nothing is saved, no number is used and the answer is the Job's new state.
    [Theory]
    [InlineData("cancel", "job.locked")]
    [InlineData("complete", "job.completed_locked")]
    [InlineData("edit", null)]
    public async Task An_AddAgain_that_loses_the_race_to_a_change_of_the_Job_saves_nothing_and_answers_the_Jobs_new_state(string change, string? code)
    {
        var races = new JobRaces();
        using var factory = await RacingDocumentsFactoryAsync(races);
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var (jobId, invoiceId) = await ApprovedInvoiceOfJobAsync(client, provider);
        await DeleteInvoiceOkAsync(client, provider, invoiceId, version: 0);
        races.BeforeSave = change switch
        {
            "cancel" => async () =>
            {
                using var canceled = await SendAsync(client, provider, HttpMethod.Post, CancelUrl(jobId), new { version = 0 });
                Assert.Equal(HttpStatusCode.OK, canceled.StatusCode);
            }
            ,
            "complete" => () => CompleteJobAsync(provider, jobId),
            _ => async () =>
            {
                using var edited = await SendAsync(client, provider, HttpMethod.Put, JobUrl(jobId), new { description = "Replace the water heater", version = 0 });
                Assert.Equal(HttpStatusCode.OK, edited.StatusCode);
            }
            ,
        };

        using var response = await SendAsync(client, provider, HttpMethod.Post, FromEstimateUrl(jobId));

        if (code is null)
        {
            await AssertChangedElsewhereAsync(response);
        }
        else
        {
            Assert.Equal([("jobId", code)], await AssertValidationFailedAsync(response));
        }

        Assert.Equal(0, await CountInvoicesAsync(factory, provider));
        Assert.Equal(1, (await LastNumbersAsync(factory, provider)).LastInvoiceNumber);
    }

    // ---- Isolation and sign-in --------------------------------------------------------------------------------------------

    [Fact]
    public async Task Another_Provider_gets_404_on_the_Invoice_and_the_Job_and_nothing_changes()
    {
        using var factory = await DatabaseFactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var providerA = await SignUpWithTaxAsync(client);
        var providerB = await SignUpWithTaxAsync(client);
        var (jobId, invoiceId) = await ApprovedInvoiceOfJobAsync(client, providerA);
        var before = await GetOkAsync(client, providerA, InvoiceUrl(invoiceId));
        using (var missing = await SendAsync(client, providerB, HttpMethod.Get, InvoiceUrl(Guid.NewGuid())))
        {
            var missingBody = await AssertNotFoundProblemAsync(missing);

            using var edit = await SendAsync(client, providerB, HttpMethod.Put, InvoiceUrl(invoiceId), EditBody(version: 0));
            Assert.Equal(missingBody, await AssertNotFoundProblemAsync(edit));
            using var delete = await SendAsync(client, providerB, HttpMethod.Delete, InvoiceDeleteUrl(invoiceId, 0));
            Assert.Equal(missingBody, await AssertNotFoundProblemAsync(delete));
            using var addAgain = await SendAsync(client, providerB, HttpMethod.Post, FromEstimateUrl(jobId));
            Assert.Equal(missingBody, await AssertNotFoundProblemAsync(addAgain));
        }

        Assert.Equal(before.ToString(), (await GetOkAsync(client, providerA, InvoiceUrl(invoiceId))).ToString());
    }

    [Fact]
    public async Task Edit_Delete_and_AddAgain_without_a_token_are_401_and_change_nothing()
    {
        using var factory = await DatabaseFactoryAsync(new FixedTimeProvider(DateTimeOffset.UtcNow));
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var (jobId, invoiceId) = await ApprovedInvoiceOfJobAsync(client, provider);
        var before = await GetOkAsync(client, provider, InvoiceUrl(invoiceId));

        using (var edit = await client.PutAsync(InvoiceUrl(invoiceId), System.Net.Http.Json.JsonContent.Create(EditBody(version: 0))))
        {
            Assert.Equal(HttpStatusCode.Unauthorized, edit.StatusCode);
        }

        using (var delete = await client.DeleteAsync(InvoiceDeleteUrl(invoiceId, 0)))
        {
            Assert.Equal(HttpStatusCode.Unauthorized, delete.StatusCode);
        }

        using (var addAgain = await client.PostAsync(FromEstimateUrl(jobId), null))
        {
            Assert.Equal(HttpStatusCode.Unauthorized, addAgain.StatusCode);
        }

        Assert.Equal(before.ToString(), (await GetOkAsync(client, provider, InvoiceUrl(invoiceId))).ToString());
    }

    private static string FromEstimateUrl(Guid jobId) => $"{InvoicesOf(jobId)}/from-estimate";

    private static string InvoiceDeleteUrl(Guid invoiceId, int version) => $"{InvoiceUrl(invoiceId)}?version={version}";

    // Labor × 2 and Valve × 1, in that order.
    private static object EditBody(int version) => new
    {
        items = new[] { EstimateItem("Labor", 80.5m, "Service", false, 2), EstimateItem("Valve", 45m, "Material", true, 1) },
        version,
    };

    private static object ValidEstimateBodyWithVersion(int version) => new { items = new[] { EstimateItem("Valve", 45m, "Material", true, 2) }, version };

    private static string[] NamesAndQuantities(JsonElement document) =>
        [.. document.GetProperty("items").EnumerateArray().Select(item => $"{item.GetProperty("name").GetString()}|{item.GetProperty("quantity").GetInt32()}")];

    private static string KeptOf(JsonElement invoice) => string.Join("|", KeptNames.Select(name => invoice.GetProperty(name).ToString()));

    // Gives the Invoice the status (Rejected by SQL; Paid by SQL on a Completed Job; Canceled by a real Cancel job) and returns its version.
    private static async Task<int> MakeInvoiceStatusAsync(
        ApiFactory factory, HttpClient client, SignedUpProvider provider, Guid jobId, Guid invoiceId, string status)
    {
        switch (status)
        {
            case "Canceled":
                using (var canceled = await SendAsync(client, provider, HttpMethod.Post, CancelUrl(jobId), new { version = 0 }))
                {
                    Assert.Equal(HttpStatusCode.OK, canceled.StatusCode);
                }

                return 1;
            case "Paid":
                await CompleteJobAsync(provider, jobId);
                await ChangeInvoiceAsync(factory, invoiceId, "Status = 'Paid'");
                return 0;
            default:
                await ChangeInvoiceAsync(factory, invoiceId, "Status = 'Rejected', RejectedOn = '2026-12-04', CustomerComment = 'Too high'");
                return 0;
        }
    }

    // An approved Estimate with its Invoice, then Cancel job and Move to Active: the Estimate is a Draft again (version 3) and the
    // Invoice Pending (version 2).
    private static async Task<(Guid JobId, Guid EstimateId, Guid InvoiceId)> ReactivatedJobAsync(HttpClient client, SignedUpProvider provider)
    {
        var (jobId, invoiceId) = await ApprovedInvoiceOfJobAsync(client, provider);
        var estimateId = (await GetJobAsync(client, provider, jobId)).GetProperty("estimate").GetProperty("id").GetGuid();
        using (var cancel = await SendAsync(client, provider, HttpMethod.Post, CancelUrl(jobId), new { version = 0 }))
        {
            Assert.Equal(HttpStatusCode.OK, cancel.StatusCode);
        }

        using (var moved = await SendAsync(client, provider, HttpMethod.Post, MoveToActiveUrl(jobId), new { version = 1 }))
        {
            Assert.Equal(HttpStatusCode.OK, moved.StatusCode);
        }

        return (jobId, estimateId, invoiceId);
    }

    private static async Task DeleteInvoiceOkAsync(HttpClient client, SignedUpProvider provider, Guid invoiceId, int version)
    {
        using var deleted = await SendAsync(client, provider, HttpMethod.Delete, InvoiceDeleteUrl(invoiceId, version));
        Assert.Equal(HttpStatusCode.NoContent, deleted.StatusCode);
    }

    // Changes rows past the API, with the values as parameters.
    private static async Task RunSqlAsync(ApiFactory factory, FormattableString sql)
    {
        await using var scope = factory.Services.CreateAsyncScope();
        await scope.ServiceProvider.GetRequiredService<AppDbContext>().Database.ExecuteSqlAsync(sql);
    }
}