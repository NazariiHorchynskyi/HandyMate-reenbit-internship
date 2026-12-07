using System.Text.Json;

using ServiceProvider.Api.Tests.TestSupport;
using ServiceProvider.Domain.Estimates;

namespace ServiceProvider.Api.Tests.Errors;

/// <summary>The Estimate Line item limits in the OpenAPI document come from <see cref="EstimateRules"/> (Design Note 4.2-T1).</summary>
public sealed class EstimateLimitsSchemaTransformerTests
{
    [Fact]
    public async Task The_document_publishes_1_to_20_items_and_a_quantity_from_1_to_999()
    {
        using var factory = new ApiFactory("Development");
        using var client = factory.CreateClient();

        var document = await client.GetStringAsync(new Uri("/openapi/v1.json", UriKind.Relative), CancellationToken.None);

        using var json = JsonDocument.Parse(document);
        var schemas = json.RootElement.GetProperty("components").GetProperty("schemas");
        var items = schemas.GetProperty("CreateEstimateRequest").GetProperty("properties").GetProperty("items");
        var quantity = schemas.GetProperty("CreateEstimateItemRequest").GetProperty("properties").GetProperty("quantity");
        Assert.Equal(1, items.GetProperty("minItems").GetInt32());
        Assert.Equal(EstimateRules.MaxItems, items.GetProperty("maxItems").GetInt32());
        Assert.Equal(1, quantity.GetProperty("minimum").GetInt32());
        Assert.Equal(EstimateRules.QuantityMax, quantity.GetProperty("maximum").GetInt32());
        Assert.Equal(20, EstimateRules.MaxItems);
        Assert.Equal(999, EstimateRules.QuantityMax);
    }

    [Theory]
    [InlineData("UpdateEstimateRequest")]
    [InlineData("ReviseEstimateRequest")]
    public async Task The_edit_and_the_revise_publish_1_to_20_items_as_the_create(string schema)
    {
        using var factory = new ApiFactory("Development");
        using var client = factory.CreateClient();

        var document = await client.GetStringAsync(new Uri("/openapi/v1.json", UriKind.Relative), CancellationToken.None);

        using var json = JsonDocument.Parse(document);
        var items = json.RootElement.GetProperty("components").GetProperty("schemas").GetProperty(schema).GetProperty("properties").GetProperty("items");
        Assert.Equal(1, items.GetProperty("minItems").GetInt32());
        Assert.Equal(EstimateRules.MaxItems, items.GetProperty("maxItems").GetInt32());
    }
}