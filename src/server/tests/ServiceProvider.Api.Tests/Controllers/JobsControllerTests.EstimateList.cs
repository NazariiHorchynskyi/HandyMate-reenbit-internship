using System.Net;
using System.Text.Json;

using ServiceProvider.Api.Errors;
using ServiceProvider.Api.Tests.TestSupport;

namespace ServiceProvider.Api.Tests.Controllers;

/// <summary><c>GET /api/estimates</c> (Story 4.13, Design Note 4.13-T1): every Estimate of the Provider, the isolation between Providers and the 401.</summary>
public sealed partial class JobsControllerTests
{
    private const string EstimatesUrl = "/api/estimates";

    private static readonly string[] EstimateListItemPropertyNames =
        ["address", "createdOn", "customerName", "id", "jobId", "jobTitle", "number", "status", "total"];

    [Fact]
    public async Task EstimateList_with_no_Estimates_returns_200_no_store_and_no_items()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);

        using var response = await SendAsync(client, provider, HttpMethod.Get, EstimatesUrl);

        var list = await AssertOkNoStoreAsync(response);
        Assert.Equal(["items"], PropertyNames(list));
        Assert.Empty(list.GetProperty("items").EnumerateArray());
    }

    [Fact]
    public async Task EstimateList_returns_a_row_with_the_Job_title_and_the_stored_total_and_never_another_Providers_Estimate()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var providerA = await SignUpWithTaxAsync(client);
        var providerB = await SignUpWithTaxAsync(client);
        var (jobId, estimate) = await CreateEstimateAsync(client, providerA);
        var (_, estimateOfB) = await CreateEstimateAsync(client, providerB);

        using var listA = await SendAsync(client, providerA, HttpMethod.Get, EstimatesUrl);
        using var listB = await SendAsync(client, providerB, HttpMethod.Get, EstimatesUrl);

        var row = Assert.Single((await AssertOkNoStoreAsync(listA)).GetProperty("items").EnumerateArray());
        Assert.Equal(EstimateListItemPropertyNames, PropertyNames(row));
        Assert.Equal(estimate.GetProperty("id").GetGuid(), row.GetProperty("id").GetGuid());
        Assert.Equal(jobId, row.GetProperty("jobId").GetGuid());
        Assert.Equal("Draft", row.GetProperty("status").GetString());
        Assert.Equal(estimate.GetProperty("number").GetString(), row.GetProperty("number").GetString());
        Assert.Equal(estimate.GetProperty("total").GetDecimal(), row.GetProperty("total").GetDecimal());
        Assert.False(string.IsNullOrEmpty(row.GetProperty("jobTitle").GetString()));
        var rowOfB = Assert.Single((await AssertOkNoStoreAsync(listB)).GetProperty("items").EnumerateArray());
        Assert.Equal(estimateOfB.GetProperty("id").GetGuid(), rowOfB.GetProperty("id").GetGuid());
    }

    [Fact]
    public async Task EstimateList_without_a_token_returns_401()
    {
        using var factory = ApiFactory.Shared();
        using var client = factory.CreateClient();

        using var response = await client.GetAsync(new Uri(EstimatesUrl, UriKind.Relative));

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        using var problem = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.Equal(ErrorCodes.Unauthorized, problem.RootElement.GetProperty("code").GetString());
    }
}