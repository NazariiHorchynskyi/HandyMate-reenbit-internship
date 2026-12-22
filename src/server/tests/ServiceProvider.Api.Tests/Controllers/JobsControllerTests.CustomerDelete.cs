using System.Net;

using ServiceProvider.Api.Errors;

namespace ServiceProvider.Api.Tests.Controllers;

/// <summary>
/// <c>DELETE /api/customers/{id}</c> and <c>canBeDeleted</c> on the Customer card (Story 2.3, Design Note 2.3-T6), with the Jobs that
/// decide them and a new Job that races with the delete. Here, not in the Customer tests, for the helpers that make the Jobs.
/// </summary>
public sealed partial class JobsControllerTests
{
    [Fact]
    public async Task Delete_customer_returns_204_and_the_Customer_is_gone_from_the_card_and_the_list()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var customerId = await CreateCustomerAsync(client, provider);
        var otherId = await CreateCustomerAsync(client, provider);

        using var response = await DeleteCustomerAsync(client, provider, customerId);

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.True(response.Headers.CacheControl?.NoStore);
        Assert.Empty(await response.Content.ReadAsStringAsync());
        using var gone = await SendAsync(client, provider, HttpMethod.Get, CustomerOf(customerId));
        await AssertNotFoundProblemAsync(gone);
        var list = await GetOkAsync(client, provider, CustomersUrl);
        Assert.Equal([otherId], list.GetProperty("items").EnumerateArray().Select(item => item.GetProperty("id").GetGuid()));
    }

    [Fact]
    public async Task Delete_of_a_deleted_missing_or_another_Providers_Customer_returns_the_same_404()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var owner = await SignUpAsync(client);
        var stranger = await SignUpAsync(client);
        var customerId = await CreateCustomerAsync(client, owner);

        using (var foreign = await DeleteCustomerAsync(client, stranger, customerId))
        using (var missing = await DeleteCustomerAsync(client, stranger, Guid.NewGuid()))
        {
            Assert.Equal(await AssertNotFoundProblemAsync(missing), await AssertNotFoundProblemAsync(foreign));
        }

        await GetOkAsync(client, owner, CustomerOf(customerId));
        await AssertCustomerDeletedAsync(client, owner, customerId);

        using var again = await DeleteCustomerAsync(client, owner, customerId);
        await AssertNotFoundProblemAsync(again);
    }

    [Theory]
    [InlineData("Active")]
    [InlineData("Completed")]
    [InlineData("Canceled")]
    public async Task A_Customer_with_a_Job_in_any_status_cannot_be_deleted_and_every_card_says_so(string status)
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var customerId = await CreateCustomerAsync(client, provider);
        var jobId = await CreateJobAsync(client, provider, ValidJob(customerId));
        if (status != "Active")
        {
            await LockJobAsync(client, provider, await GetJobAsync(client, provider, jobId), status);
        }

        using var response = await DeleteCustomerAsync(client, provider, customerId);

        await AssertCustomerCannotBeDeletedAsync(response);
        await GetJobAsync(client, provider, jobId);
        var cards = await CanBeDeletedOnEveryCardAsync(client, provider, customerId);
        Assert.Equal([false, false, false, false], cards);
    }

    [Fact]
    public async Task CanBeDeleted_is_true_with_no_Jobs_on_every_card_but_the_archived_one()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);

        using var created = await SendAsync(client, provider, HttpMethod.Post, CustomersUrl, new { name = "Linda", email = "l@example.com" });
        var card = await ReadJsonAsync(created);

        Assert.True(card.GetProperty("canBeDeleted").GetBoolean());
        var cards = await CanBeDeletedOnEveryCardAsync(client, provider, card.GetProperty("id").GetGuid());
        Assert.Equal([true, true, false, true], cards);
    }

    // No screen offers it; it happens when the Customer is archived on another device while the Provider confirms the delete.
    [Fact]
    public async Task An_archived_Customer_with_no_Jobs_cannot_be_deleted()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var customerId = await CreateCustomerAsync(client, provider);
        using (var archived = await SendAsync(client, provider, HttpMethod.Post, $"{CustomerOf(customerId)}/archive"))
        {
            await AssertOkNoStoreAsync(archived);
        }

        using var response = await DeleteCustomerAsync(client, provider, customerId);

        await AssertCustomerCannotBeDeletedAsync(response);
        await GetOkAsync(client, provider, CustomerOf(customerId));
    }

    [Fact]
    public async Task A_Customer_whose_only_Job_was_deleted_can_be_deleted()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var customerId = await CreateCustomerAsync(client, provider);
        var jobId = await CreateJobAsync(client, provider, ValidJob(customerId));
        using (var deletedJob = await SendAsync(client, provider, HttpMethod.Delete, JobUrl(jobId)))
        {
            Assert.Equal(HttpStatusCode.NoContent, deletedJob.StatusCode);
        }

        Assert.True((await GetOkAsync(client, provider, CustomerOf(customerId))).GetProperty("canBeDeleted").GetBoolean());
        await AssertCustomerDeletedAsync(client, provider, customerId);
    }

    // The same answer whether the Customer was deleted before the server's check or between the check and the insert.
    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task A_new_Job_for_a_deleted_Customer_is_customer_not_found(bool betweenCheckAndInsert)
    {
        var races = new JobRaces();
        using var factory = await RacingFactoryAsync(TimeProvider.System, races);
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var customerId = await CreateCustomerAsync(client, provider);
        if (betweenCheckAndInsert)
        {
            races.BeforeSave = () => AssertCustomerDeletedAsync(client, provider, customerId);
        }
        else
        {
            await AssertCustomerDeletedAsync(client, provider, customerId);
        }

        using var response = await SendAsync(client, provider, HttpMethod.Post, JobsUrl, ValidJob(customerId));

        Assert.Equal([("customerId", ErrorCodes.JobCustomerNotFound)], await AssertValidationFailedAsync(response));
        Assert.Equal(0, await CountJobsAsync(factory, provider));
    }

    private static string CustomerOf(Guid customerId) => $"{CustomersUrl}/{customerId}";

    private static Task<HttpResponseMessage> DeleteCustomerAsync(HttpClient client, SignedUpProvider provider, Guid customerId) =>
        SendAsync(client, provider, HttpMethod.Delete, CustomerOf(customerId));

    private static async Task AssertCustomerDeletedAsync(HttpClient client, SignedUpProvider provider, Guid customerId)
    {
        using var deleted = await DeleteCustomerAsync(client, provider, customerId);
        Assert.Equal(HttpStatusCode.NoContent, deleted.StatusCode);
    }

    private static async Task AssertCustomerCannotBeDeletedAsync(HttpResponseMessage response)
    {
        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
        Assert.Equal(ApiProblems.ContentType, response.Content.Headers.ContentType?.MediaType);
        Assert.True(response.Headers.CacheControl?.NoStore);
        Assert.Equal(ErrorCodes.CustomerCannotBeDeleted, (await ReadJsonAsync(response)).GetProperty("code").GetString());
    }

    /// <summary><c>canBeDeleted</c> in the answers of a read, an edit, an archive and a restore, in this order.</summary>
    private static async Task<bool[]> CanBeDeletedOnEveryCardAsync(HttpClient client, SignedUpProvider provider, Guid customerId)
    {
        var read = await GetOkAsync(client, provider, CustomerOf(customerId));
        using var edited = await SendAsync(
            client,
            provider,
            HttpMethod.Put,
            CustomerOf(customerId),
            new { name = "Linda", email = "new@example.com", version = read.GetProperty("version").GetInt32() });
        using var archived = await SendAsync(client, provider, HttpMethod.Post, $"{CustomerOf(customerId)}/archive");
        using var restored = await SendAsync(client, provider, HttpMethod.Post, $"{CustomerOf(customerId)}/restore");
        return
        [
            read.GetProperty("canBeDeleted").GetBoolean(),
            (await AssertOkNoStoreAsync(edited)).GetProperty("canBeDeleted").GetBoolean(),
            (await AssertOkNoStoreAsync(archived)).GetProperty("canBeDeleted").GetBoolean(),
            (await AssertOkNoStoreAsync(restored)).GetProperty("canBeDeleted").GetBoolean(),
        ];
    }
}