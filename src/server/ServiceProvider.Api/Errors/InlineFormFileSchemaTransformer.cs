using Microsoft.AspNetCore.OpenApi;
using Microsoft.OpenApi;

namespace ServiceProvider.Api.Errors;

/// <summary>
/// Writes an uploaded file in the OpenAPI document as <c>{ "type": "string", "format": "binary" }</c> where it is used,
/// instead of as a reference to a shared <c>IFormFile</c> schema. NSwag emits the <c>FileParameter</c> interface of the
/// generated client only for the inline form, so with the reference the client does not compile.
/// </summary>
internal sealed class InlineFormFileSchemaTransformer : IOpenApiDocumentTransformer
{
    private const string FormFileSchemaId = "IFormFile";

    public Task TransformAsync(OpenApiDocument document, OpenApiDocumentTransformerContext context, CancellationToken cancellationToken)
    {
        var operations = document.Paths.Values.Where(path => path.Operations is not null).SelectMany(path => path.Operations!.Values);
        foreach (var operation in operations)
        {
            var contents = operation.RequestBody?.Content?.Values ?? Enumerable.Empty<OpenApiMediaType>();
            foreach (var content in contents)
            {
                if (content.Schema?.Properties is not { } properties)
                {
                    continue;
                }

                foreach (var name in properties.Where(property => IsFormFile(property.Value)).Select(property => property.Key).ToList())
                {
                    properties[name] = new OpenApiSchema { Type = JsonSchemaType.String, Format = "binary" };
                }
            }
        }

        document.Components?.Schemas?.Remove(FormFileSchemaId);
        return Task.CompletedTask;
    }

    private static bool IsFormFile(IOpenApiSchema schema) =>
        schema is OpenApiSchemaReference reference && reference.Reference.Id == FormFileSchemaId;
}