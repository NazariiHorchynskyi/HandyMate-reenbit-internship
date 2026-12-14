using System.Text.Json;

using ServiceProvider.Api.Tests.TestSupport;

namespace ServiceProvider.Api.Tests.Errors;

/// <summary>An enum used only as a nullable property keeps only its names in the OpenAPI document, so the generated client types the property with the real enum.</summary>
public sealed class NullableEnumSchemaTransformerTests
{
    [Fact]
    public async Task PaymentMethod_has_only_Online_and_Cash_and_the_Invoice_property_refers_to_it()
    {
        using var factory = new ApiFactory("Development");
        using var client = factory.CreateClient();

        var document = await client.GetStringAsync(new Uri("/openapi/v1.json", UriKind.Relative), CancellationToken.None);

        using var json = JsonDocument.Parse(document);
        var schemas = json.RootElement.GetProperty("components").GetProperty("schemas");
        var values = schemas.GetProperty("PaymentMethod").GetProperty("enum").EnumerateArray().Select(value => value.GetString());
        Assert.Equal(["Online", "Cash"], values);
        Assert.Contains("PaymentMethod", schemas.GetProperty("InvoiceResponse").GetProperty("properties").GetProperty("paymentMethod").GetRawText(), StringComparison.Ordinal);
    }
}