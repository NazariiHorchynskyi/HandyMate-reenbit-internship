using System.Text.Json;

using ServiceProvider.Api.Tests.TestSupport;

namespace ServiceProvider.Api.Tests.Errors;

/// <summary>An <c>int</c> query parameter is a plain int32 in the OpenAPI document, so the generated client types it as a number (Design Note 4.4-T1).</summary>
public sealed class StrictNumberSchemaTransformerTests
{
    [Fact]
    public async Task The_version_query_of_the_Estimate_delete_is_an_integer_without_anyOf_or_pattern()
    {
        using var factory = new ApiFactory("Development");
        using var client = factory.CreateClient();

        var document = await client.GetStringAsync(new Uri("/openapi/v1.json", UriKind.Relative), CancellationToken.None);

        using var json = JsonDocument.Parse(document);
        var parameters = json.RootElement.GetProperty("paths").GetProperty("/api/estimates/{id}").GetProperty("delete").GetProperty("parameters");
        var version = parameters.EnumerateArray().Single(parameter => parameter.GetProperty("name").GetString() == "version").GetProperty("schema");
        Assert.Equal("integer", version.GetProperty("type").GetString());
        Assert.Equal("int32", version.GetProperty("format").GetString());
        Assert.False(version.TryGetProperty("anyOf", out _));
        Assert.False(version.TryGetProperty("pattern", out _));
    }
}