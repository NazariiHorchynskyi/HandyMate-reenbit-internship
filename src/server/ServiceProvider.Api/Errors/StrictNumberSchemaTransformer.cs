using System.Text.Json.Serialization;

using Microsoft.AspNetCore.OpenApi;
using Microsoft.OpenApi;

namespace ServiceProvider.Api.Errors;

/// <summary>
/// Writes a nullable number marked <c>[JsonNumberHandling(Strict)]</c>, such as the tax rate, as a plain nullable number
/// in the OpenAPI document. For a nullable number the generator ignores the property's number handling and also allows a
/// numeric string (with a pattern), which the API refuses; NSwag would then make a separate type for the property.
/// </summary>
internal sealed class StrictNumberSchemaTransformer : IOpenApiSchemaTransformer
{
    public Task TransformAsync(OpenApiSchema schema, OpenApiSchemaTransformerContext context, CancellationToken cancellationToken)
    {
        if (context.JsonPropertyInfo is { NumberHandling: JsonNumberHandling.Strict } property
            && Nullable.GetUnderlyingType(property.PropertyType) is not null
            && schema.Type is { } type
            && type.HasFlag(JsonSchemaType.String)
            && (type.HasFlag(JsonSchemaType.Number) || type.HasFlag(JsonSchemaType.Integer)))
        {
            schema.Type = type & ~JsonSchemaType.String;
            schema.Pattern = null;
        }

        return Task.CompletedTask;
    }
}