using System.Text.Json.Nodes;

using Microsoft.AspNetCore.OpenApi;
using Microsoft.OpenApi;

using ServiceProvider.Api.Dto;

namespace ServiceProvider.Api.Errors;

/// <summary>
/// Lists every <see cref="ErrorCodes"/> value as the allowed values of <see cref="ApiProblemDetails.Code"/>
/// and <see cref="ApiFieldError.Code"/> in the OpenAPI document.
/// </summary>
internal sealed class ErrorCodeSchemaTransformer : IOpenApiSchemaTransformer
{
    public Task TransformAsync(OpenApiSchema schema, OpenApiSchemaTransformerContext context, CancellationToken cancellationToken)
    {
        if ((context.JsonTypeInfo.Type == typeof(ApiProblemDetails) || context.JsonTypeInfo.Type == typeof(ApiFieldError))
            && schema.Properties is not null
            && schema.Properties.TryGetValue("code", out var code)
            && code is OpenApiSchema codeSchema)
        {
            codeSchema.Enum = ErrorCodes.All.Select(value => (JsonNode)JsonValue.Create(value)).ToList();
        }

        return Task.CompletedTask;
    }
}