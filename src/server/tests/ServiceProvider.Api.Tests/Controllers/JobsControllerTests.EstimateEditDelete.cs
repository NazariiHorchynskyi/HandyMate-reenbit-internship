using System.Net;
using System.Text;
using System.Text.Json;

using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

using ServiceProvider.Api.Errors;
using ServiceProvider.Api.Tests.TestSupport;
using ServiceProvider.Infrastructure.Persistence;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Api.Tests.Controllers;

/// <summary>
/// <c>PUT /api/estimates/{id}</c> and <c>DELETE /api/estimates/{id}?version=N</c> (Story 4.4, Design Note 4.4-T1, section 2),
/// with the isolation between Providers. They live in this partial class because they share the Job and Estimate helpers.
/// </summary>
public sealed partial class JobsControllerTests
{
    [Fact]
    public async Task EditEstimate_returns_200_with_the_new_items_and_totals_version_plus_1_and_the_same_body_as_the_read()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var (jobId, estimate) = await CreateEstimateAsync(client, provider);
        var id = estimate.GetProperty("id").GetGuid();
        var oldItemIds = ItemIdsOf(estimate);

        using var response = await SendAsync(client, provider, HttpMethod.Put, EstimateUrl(id), new
        {
            items = new object[] { EstimateItem("  Pipe ", 20m, "Material", true, 3), EstimateItem("Labor", 80.5m, "Service", false, 1) },
            version = 0,
        });

        var edited = await AssertOkNoStoreAsync(response);
        Assert.Equal(EstimatePropertyNames, PropertyNames(edited));
        Assert.Equal(1, edited.GetProperty("version").GetInt32());
        Assert.Equal(["Pipe", "Labor"], edited.GetProperty("items").EnumerateArray().Select(item => item.GetProperty("name").GetString()));
        Assert.Empty(ItemIdsOf(edited).Intersect(oldItemIds));
        Assert.Equal(140.5m, edited.GetProperty("subtotal").GetDecimal());
        Assert.Equal(("Sales tax", 8.25m, 4.95m, 145.45m), (
            edited.GetProperty("taxName").GetString(),
            edited.GetProperty("taxRate").GetDecimal(),
            edited.GetProperty("tax").GetDecimal(),
            edited.GetProperty("total").GetDecimal()));
        foreach (var name in new[] { "number", "createdOn", "customerName", "customerPhone", "address", "status", "jobId" })
        {
            Assert.Equal(estimate.GetProperty(name).ToString(), edited.GetProperty(name).ToString());
        }

        Assert.Equal(jobId, edited.GetProperty("jobId").GetGuid());
        using var read = await SendAsync(client, provider, HttpMethod.Get, EstimateUrl(id));
        Assert.Equal(edited.ToString(), (await AssertOkNoStoreAsync(read)).ToString());
        var job = await GetJobAsync(client, provider, jobId);
        Assert.Equal(0, job.GetProperty("version").GetInt32());
        Assert.Equal(145.45m, job.GetProperty("estimate").GetProperty("total").GetDecimal());
    }

    // The test server does not enforce [RequestSizeLimit] (Kestrel does), so this test runs the API on Kestrel.
    // It builds its own host: Kestrel must be chosen before the host starts, and a shared host is already running.
    [Fact]
    public async Task EditEstimate_with_a_body_over_the_size_limit_is_unreadable_and_changes_nothing()
    {
        using var factory = new ApiFactory(connectionString: await SqlServerTestDatabase.GetConnectionStringAsync());
        factory.UseKestrel(0);
        factory.StartServer();
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var (_, estimate) = await CreateEstimateAsync(client, provider);
        var id = estimate.GetProperty("id").GetGuid();
        var json = JsonSerializer.Serialize(new { items = new[] { EstimateItem(new string('a', 65 * 1024), 45m, "Material", true, 2) }, version = 0 });
        using var request = new HttpRequestMessage(HttpMethod.Put, EstimateUrl(id))
        {
            Content = new StringContent(json, Encoding.UTF8, "application/json"),
        };
        request.Headers.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", provider.AccessToken);

        using var response = await client.SendAsync(request);

        await AssertUnreadableBodyAsync(response);
        using var read = await SendAsync(client, provider, HttpMethod.Get, EstimateUrl(id));
        var unchanged = await AssertOkNoStoreAsync(read);
        Assert.Equal(0, unchanged.GetProperty("version").GetInt32());
        Assert.Equal(ItemIdsOf(estimate), ItemIdsOf(unchanged));
    }

    [Fact]
    public async Task EditEstimate_takes_the_current_tax_settings_and_keeps_the_number_and_the_Providers_counter()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var (_, estimate) = await CreateEstimateAsync(client, provider);
        Assert.Equal(8.25m, estimate.GetProperty("taxRate").GetDecimal());
        await SetUpTaxAsync(client, provider, 9m, "VAT");

        using var response = await SendAsync(client, provider, HttpMethod.Put, EstimateUrl(estimate.GetProperty("id").GetGuid()), new
        {
            items = new[] { EstimateItem("Valve", 45m, "Material", true, 2) },
            version = 0,
        });

        var edited = await AssertOkNoStoreAsync(response);
        Assert.Equal(("VAT", 9m, 8.10m, 98.10m), (
            edited.GetProperty("taxName").GetString(),
            edited.GetProperty("taxRate").GetDecimal(),
            edited.GetProperty("tax").GetDecimal(),
            edited.GetProperty("total").GetDecimal()));
        Assert.Equal("E-0001", edited.GetProperty("number").GetString());
        var (_, next) = await CreateEstimateAsync(client, provider);
        Assert.Equal("E-0002", next.GetProperty("number").GetString());
    }

    [Fact]
    public async Task EditEstimate_to_items_with_no_Taxable_item_has_no_tax_and_a_total_equal_to_the_subtotal()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var (_, estimate) = await CreateEstimateAsync(client, provider);

        using var response = await SendAsync(client, provider, HttpMethod.Put, EstimateUrl(estimate.GetProperty("id").GetGuid()), new
        {
            items = new[] { EstimateItem("Labor", 80.5m, "Service", false, 1) },
            version = 0,
        });

        var edited = await AssertOkNoStoreAsync(response);
        Assert.Equal(JsonValueKind.Null, edited.GetProperty("tax").ValueKind);
        Assert.Equal(JsonValueKind.Null, edited.GetProperty("taxName").ValueKind);
        Assert.Equal(JsonValueKind.Null, edited.GetProperty("taxRate").ValueKind);
        Assert.Equal(80.5m, edited.GetProperty("subtotal").GetDecimal());
        Assert.Equal(80.5m, edited.GetProperty("total").GetDecimal());
    }

    [Fact]
    public async Task EditEstimate_with_an_older_version_returns_409_and_changes_nothing()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var (_, estimate) = await CreateEstimateAsync(client, provider);
        var url = EstimateUrl(estimate.GetProperty("id").GetGuid());
        using (var first = await SendAsync(client, provider, HttpMethod.Put, url, new { items = new[] { EstimateItem("Pipe", 20m, "Material", true, 1) }, version = 0 }))
        {
            Assert.Equal(HttpStatusCode.OK, first.StatusCode);
        }

        using var stale = await SendAsync(client, provider, HttpMethod.Put, url, new { items = new[] { EstimateItem("Other", 1m, "Material", true, 1) }, version = 0 });

        await AssertChangedElsewhereAsync(stale);
        using var read = await SendAsync(client, provider, HttpMethod.Get, url);
        var current = await AssertOkNoStoreAsync(read);
        Assert.Equal(1, current.GetProperty("version").GetInt32());
        Assert.Equal(["Pipe"], current.GetProperty("items").EnumerateArray().Select(item => item.GetProperty("name").GetString()));
    }

    [Theory]
    [InlineData("Approved")]
    [InlineData("NotApproved")]
    [InlineData("Canceled")]
    public async Task Edit_and_delete_of_an_Estimate_that_is_not_a_Draft_return_not_draft_on_id_and_change_nothing(string status)
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var (_, estimate) = await CreateEstimateAsync(client, provider);
        var id = estimate.GetProperty("id").GetGuid();
        // Nothing sets these statuses by an answer yet (Story 4.6), so the row is changed the way the answer will; the version
        // stays 0.
        await SetEstimateStatusAsync(factory, id, status);
        using var before = await SendAsync(client, provider, HttpMethod.Get, EstimateUrl(id));
        var unchanged = (await AssertOkNoStoreAsync(before)).ToString();

        using var edit = await SendAsync(client, provider, HttpMethod.Put, EstimateUrl(id), new { items = new[] { EstimateItem("Pipe", 20m, "Material", true, 1) }, version = 0 });
        using var delete = await SendAsync(client, provider, HttpMethod.Delete, $"{EstimateUrl(id)}?version=0");

        Assert.Equal([("id", ErrorCodes.EstimateNotDraft)], await AssertValidationFailedAsync(edit));
        Assert.Equal([("id", ErrorCodes.EstimateNotDraft)], await AssertValidationFailedAsync(delete));
        using var after = await SendAsync(client, provider, HttpMethod.Get, EstimateUrl(id));
        Assert.Equal(unchanged, (await AssertOkNoStoreAsync(after)).ToString());
    }

    [Fact]
    public async Task Edit_with_bad_items_returns_the_item_codes_and_keeps_the_old_items()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var (_, estimate) = await CreateEstimateAsync(client, provider);
        var url = EstimateUrl(estimate.GetProperty("id").GetGuid());

        using var none = await SendAsync(client, provider, HttpMethod.Put, url, new { items = Array.Empty<object>(), version = 0 });
        using var missing = await SendAsync(client, provider, HttpMethod.Put, url, new { version = 0 });
        using var tooMany = await SendAsync(
            client, provider, HttpMethod.Put, url, new { items = Enumerable.Repeat(EstimateItem("Valve", 45m, "Material", true, 1), 21).ToArray(), version = 0 });
        using var fields = await SendAsync(client, provider, HttpMethod.Put, url, new
        {
            items = new object[] { EstimateItem(" ", 45m, "Material", true, 1), EstimateItem("Valve", 45m, "Material", true, 1000) },
            version = 0,
        });

        Assert.Equal([("items", ErrorCodes.EstimateItemsRequired)], await AssertValidationFailedAsync(none));
        Assert.Equal([("items", ErrorCodes.EstimateItemsRequired)], await AssertValidationFailedAsync(missing));
        Assert.Equal([("items", ErrorCodes.EstimateTooManyItems)], await AssertValidationFailedAsync(tooMany));
        Assert.Equal(
            [("items[0].name", ErrorCodes.EstimateItemNameRequired), ("items[1].quantity", ErrorCodes.EstimateItemQuantityOutOfRange)],
            await AssertValidationFailedAsync(fields));
        using var read = await SendAsync(client, provider, HttpMethod.Get, url);
        Assert.Equal(estimate.ToString(), (await AssertOkNoStoreAsync(read)).ToString());
    }

    [Fact]
    public async Task Edit_with_a_Taxable_item_while_the_tax_rate_is_0_returns_tax_rate_required_and_keeps_the_old_items()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var (_, estimate) = await CreateEstimateAsync(client, provider);
        var url = EstimateUrl(estimate.GetProperty("id").GetGuid());
        await SetUpTaxAsync(client, provider, 0m);

        using var taxable = await SendAsync(client, provider, HttpMethod.Put, url, new { items = new[] { EstimateItem("Pipe", 20m, "Material", true, 1) }, version = 0 });
        using var badFieldFirst = await SendAsync(client, provider, HttpMethod.Put, url, new { items = new[] { EstimateItem("Pipe", 20m, "Material", true, 0) }, version = 0 });
        using var untaxed = await SendAsync(client, provider, HttpMethod.Put, url, new { items = new[] { EstimateItem("Labor", 20m, "Service", false, 1) }, version = 0 });

        Assert.Equal([("items", ErrorCodes.EstimateTaxRateRequired)], await AssertValidationFailedAsync(taxable));
        Assert.Equal([("items[0].quantity", ErrorCodes.EstimateItemQuantityOutOfRange)], await AssertValidationFailedAsync(badFieldFirst));
        Assert.Equal(HttpStatusCode.OK, untaxed.StatusCode);
    }

    [Fact]
    public async Task A_missing_deleted_or_another_Providers_Estimate_returns_the_same_404_on_edit_and_delete_and_nothing_changes()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var providerA = await SignUpWithTaxAsync(client);
        var providerB = await SignUpWithTaxAsync(client);
        var (_, estimateOfA) = await CreateEstimateAsync(client, providerA);
        var (_, deletedOfB) = await CreateEstimateAsync(client, providerB);
        var idOfA = estimateOfA.GetProperty("id").GetGuid();
        var deletedId = deletedOfB.GetProperty("id").GetGuid();
        using (var deleted = await SendAsync(client, providerB, HttpMethod.Delete, $"{EstimateUrl(deletedId)}?version=0"))
        {
            Assert.Equal(HttpStatusCode.NoContent, deleted.StatusCode);
        }

        var edit = new { items = new[] { EstimateItem("Pipe", 20m, "Material", true, 1) }, version = 0 };
        using var missingEdit = await SendAsync(client, providerB, HttpMethod.Put, EstimateUrl(Guid.NewGuid()), edit);
        var missingBody = await AssertNotFoundProblemAsync(missingEdit);
        using var missingDelete = await SendAsync(client, providerB, HttpMethod.Delete, $"{EstimateUrl(Guid.NewGuid())}?version=0");
        Assert.Equal(missingBody, await AssertNotFoundProblemAsync(missingDelete));

        foreach (var id in new[] { idOfA, deletedId })
        {
            using var foreignEdit = await SendAsync(client, providerB, HttpMethod.Put, EstimateUrl(id), edit);
            Assert.Equal(missingBody, await AssertNotFoundProblemAsync(foreignEdit));
            using var foreignDelete = await SendAsync(client, providerB, HttpMethod.Delete, $"{EstimateUrl(id)}?version=0");
            Assert.Equal(missingBody, await AssertNotFoundProblemAsync(foreignDelete));
        }

        using var again = await SendAsync(client, providerB, HttpMethod.Delete, $"{EstimateUrl(deletedId)}?version=0");
        Assert.Equal(missingBody, await AssertNotFoundProblemAsync(again));
        using var read = await SendAsync(client, providerA, HttpMethod.Get, EstimateUrl(idOfA));
        Assert.Equal(estimateOfA.ToString(), (await AssertOkNoStoreAsync(read)).ToString());
    }

    [Theory]
    [InlineData("PUT")]
    [InlineData("DELETE")]
    public async Task No_token_returns_401_on_estimate_edit_and_delete(string method)
    {
        using var factory = ApiFactory.Shared();
        using var client = factory.CreateClient();
        using var request = new HttpRequestMessage(
            new HttpMethod(method),
            "/api/estimates/00000000-0000-0000-0000-000000000001" + (method == "DELETE" ? "?version=0" : string.Empty))
        {
            Content = method == "PUT" ? new StringContent("""{"items":[],"version":0}""", Encoding.UTF8, "application/json") : null,
        };

        using var response = await client.SendAsync(request);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        using var problem = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.Equal(ErrorCodes.Unauthorized, problem.RootElement.GetProperty("code").GetString());
    }

    [Theory]
    [InlineData("""{"items":[{"name":"Valve","unitPrice":45,"type":"Material","taxable":true,"quantity":1}]}""")]
    [InlineData("""{"items":[{"name":"Valve","unitPrice":45,"type":"Material","taxable":true,"quantity":1}],"version":"0"}""")]
    [InlineData("null")]
    public async Task Edit_without_a_number_version_is_unreadable_and_changes_nothing(string body)
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var (_, estimate) = await CreateEstimateAsync(client, provider);
        var url = EstimateUrl(estimate.GetProperty("id").GetGuid());
        using var request = new HttpRequestMessage(HttpMethod.Put, url) { Content = new StringContent(body, Encoding.UTF8, "application/json") };
        request.Headers.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", provider.AccessToken);

        using var response = await client.SendAsync(request);

        await AssertUnreadableBodyAsync(response);
        using var read = await SendAsync(client, provider, HttpMethod.Get, url);
        Assert.Equal(estimate.ToString(), (await AssertOkNoStoreAsync(read)).ToString());
    }

    [Theory]
    [InlineData("")]
    [InlineData("?version=abc")]
    [InlineData("?version=")]
    public async Task Delete_with_a_missing_or_non_numeric_version_is_unreadable_and_deletes_nothing(string query)
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var (_, estimate) = await CreateEstimateAsync(client, provider);
        var url = EstimateUrl(estimate.GetProperty("id").GetGuid());

        using var response = await SendAsync(client, provider, HttpMethod.Delete, url + query);

        await AssertUnreadableBodyAsync(response);
        using var read = await SendAsync(client, provider, HttpMethod.Get, url);
        Assert.Equal(estimate.ToString(), (await AssertOkNoStoreAsync(read)).ToString());
    }

    [Fact]
    public async Task DeleteEstimate_returns_204_removes_the_Line_items_frees_the_Job_and_the_next_Estimate_is_E_0002()
    {
        var clock = new FixedTimeProvider(DateTimeOffset.UtcNow);
        using var factory = await DatabaseFactoryAsync(clock);
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var job = await CreateJobWithVisitsAsync(client, provider, Visit(DayIn(clock, 1), "09:00:00", "10:00:00", "Inspect the leak"));
        var jobId = job.GetProperty("id").GetGuid();
        using var created = await SendAsync(client, provider, HttpMethod.Post, EstimatesOf(jobId), new
        {
            items = new object[] { EstimateItem("Valve", 45m, "Material", true, 2), EstimateItem("Labor", 80.5m, "Service", false, 1) },
        });
        var estimate = await ReadJsonAsync(created);
        var id = estimate.GetProperty("id").GetGuid();
        Assert.Equal(2, await CountLineItemsAsync(factory, provider));

        using var response = await SendAsync(client, provider, HttpMethod.Delete, $"{EstimateUrl(id)}?version=0");

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.True(response.Headers.CacheControl?.NoStore);
        Assert.Equal(0, await CountEstimatesAsync(factory, provider));
        Assert.Equal(0, await CountLineItemsAsync(factory, provider));
        using (var gone = await SendAsync(client, provider, HttpMethod.Get, EstimateUrl(id)))
        {
            await AssertNotFoundProblemAsync(gone);
        }

        var freed = await GetJobAsync(client, provider, jobId);
        Assert.Equal(JsonValueKind.Null, freed.GetProperty("estimate").ValueKind);
        Assert.Equal(job.GetProperty("version").GetInt32(), freed.GetProperty("version").GetInt32());
        using var next = await SendAsync(client, provider, HttpMethod.Post, EstimatesOf(jobId), ValidEstimateBody());
        Assert.Equal(HttpStatusCode.Created, next.StatusCode);
        Assert.Equal("E-0002", (await ReadJsonAsync(next)).GetProperty("number").GetString());
    }

    [Fact]
    public async Task DeleteEstimate_with_an_older_version_returns_409_and_deletes_nothing()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var (_, estimate) = await CreateEstimateAsync(client, provider);
        var url = EstimateUrl(estimate.GetProperty("id").GetGuid());
        using (var edit = await SendAsync(client, provider, HttpMethod.Put, url, new { items = new[] { EstimateItem("Pipe", 20m, "Material", true, 1) }, version = 0 }))
        {
            Assert.Equal(HttpStatusCode.OK, edit.StatusCode);
        }

        using var stale = await SendAsync(client, provider, HttpMethod.Delete, $"{url}?version=0");

        await AssertChangedElsewhereAsync(stale);
        Assert.Equal(1, await CountEstimatesAsync(factory, provider));
        using var current = await SendAsync(client, provider, HttpMethod.Delete, $"{url}?version=1");
        Assert.Equal(HttpStatusCode.NoContent, current.StatusCode);
    }

    [Fact]
    public async Task Edit_with_20_items_keeps_the_order_sent()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var (_, estimate) = await CreateEstimateAsync(client, provider);
        var names = Enumerable.Range(1, 20).Select(number => $"Item {21 - number}").ToArray();

        using var response = await SendAsync(client, provider, HttpMethod.Put, EstimateUrl(estimate.GetProperty("id").GetGuid()), new
        {
            items = names.Select(name => EstimateItem(name, 1m, "Service", false, 1)).ToArray(),
            version = 0,
        });

        var edited = await AssertOkNoStoreAsync(response);
        Assert.Equal(names, edited.GetProperty("items").EnumerateArray().Select(item => item.GetProperty("name").GetString()));
        Assert.Equal(20m, edited.GetProperty("total").GetDecimal());
    }

    [Fact]
    public async Task Cancel_then_move_to_Active_gives_the_Estimate_version_1_then_2_and_the_edit_needs_the_version_read_last()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpWithTaxAsync(client);
        var (jobId, estimate) = await CreateEstimateAsync(client, provider);
        var id = estimate.GetProperty("id").GetGuid();
        var body = new { items = new[] { EstimateItem("Pipe", 20m, "Material", true, 1) }, version = 1 };
        using (var cancel = await SendAsync(client, provider, HttpMethod.Post, CancelUrl(jobId), new { version = 0 }))
        {
            Assert.Equal(HttpStatusCode.OK, cancel.StatusCode);
        }

        using (var read = await SendAsync(client, provider, HttpMethod.Get, EstimateUrl(id)))
        {
            var canceled = await AssertOkNoStoreAsync(read);
            Assert.Equal(("Canceled", 1), (canceled.GetProperty("status").GetString(), canceled.GetProperty("version").GetInt32()));
        }

        Assert.Equal(1, (await GetJobAsync(client, provider, jobId)).GetProperty("estimate").GetProperty("version").GetInt32());
        using (var edit = await SendAsync(client, provider, HttpMethod.Put, EstimateUrl(id), body))
        {
            Assert.Equal([("id", ErrorCodes.EstimateNotDraft)], await AssertValidationFailedAsync(edit));
        }

        using (var delete = await SendAsync(client, provider, HttpMethod.Delete, $"{EstimateUrl(id)}?version=1"))
        {
            Assert.Equal([("id", ErrorCodes.EstimateNotDraft)], await AssertValidationFailedAsync(delete));
        }

        using (var active = await SendAsync(client, provider, HttpMethod.Post, MoveToActiveUrl(jobId), new { version = 1 }))
        {
            Assert.Equal(HttpStatusCode.OK, active.StatusCode);
        }

        using (var read = await SendAsync(client, provider, HttpMethod.Get, EstimateUrl(id)))
        {
            var draft = await AssertOkNoStoreAsync(read);
            Assert.Equal(("Draft", 2), (draft.GetProperty("status").GetString(), draft.GetProperty("version").GetInt32()));
        }

        Assert.Equal(2, (await GetJobAsync(client, provider, jobId)).GetProperty("estimate").GetProperty("version").GetInt32());
        using (var stale = await SendAsync(client, provider, HttpMethod.Put, EstimateUrl(id), body))
        {
            await AssertChangedElsewhereAsync(stale);
        }

        using var current = await SendAsync(client, provider, HttpMethod.Put, EstimateUrl(id), new { body.items, version = 2 });
        Assert.Equal(3, (await AssertOkNoStoreAsync(current)).GetProperty("version").GetInt32());
    }

    private static Guid[] ItemIdsOf(JsonElement estimate) =>
        [.. estimate.GetProperty("items").EnumerateArray().Select(item => item.GetProperty("id").GetGuid())];

    private static async Task SetEstimateStatusAsync(ApiFactory factory, Guid estimateId, string status)
    {
        await using var scope = factory.Services.CreateAsyncScope();
        var dbContext = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        await dbContext.Database.ExecuteSqlAsync($"UPDATE Estimates SET Status = {status} WHERE Id = {estimateId}");
    }
}