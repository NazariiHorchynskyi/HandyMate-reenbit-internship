using Microsoft.AspNetCore.OpenApi;
using Microsoft.OpenApi;

namespace ServiceProvider.Api.Errors;

/// <summary>
/// Drops <c>null</c> from the values of an enum schema. When an enum is used only as a nullable property, such as
/// <c>PaymentMethod?</c> on the Invoice, the generator lists <c>null</c> among the enum values; NSwag then
/// emits an empty interface (<c>PaymentMethod2</c>) for the property and the real enum stays unused. Nullability belongs on the
/// property, so the schema keeps only the names of the enum.
/// </summary>
internal sealed class NullableEnumSchemaTransformer : IOpenApiSchemaTransformer
{
    public Task TransformAsync(OpenApiSchema schema, OpenApiSchemaTransformerContext context, CancellationToken cancellationToken)
    {
        if (schema.Enum is { Count: > 0 } values && values.Any(value => value is null))
        {
            var kept = values.Where(value => value is not null).ToList();
            schema.Enum = kept;
        }

        return Task.CompletedTask;
    }
}