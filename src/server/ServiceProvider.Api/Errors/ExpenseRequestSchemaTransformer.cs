using Microsoft.AspNetCore.OpenApi;
using Microsoft.OpenApi;

using ServiceProvider.Api.Dto;

namespace ServiceProvider.Api.Errors;

/// <summary>
/// The Expense bodies take <c>name</c> and <c>amount</c> as nullable on purpose: a missing value reaches the handler and
/// becomes a field error, not a generic <c>validation.failed</c>. The generator lists them as <c>required</c> only because
/// they are constructor parameters; this takes them out of <c>required</c>, so the document does not promise more than
/// the API enforces. The <c>version</c> of the edit stays required.
/// </summary>
internal sealed class ExpenseRequestSchemaTransformer : IOpenApiSchemaTransformer
{
    public Task TransformAsync(OpenApiSchema schema, OpenApiSchemaTransformerContext context, CancellationToken cancellationToken)
    {
        if (context.JsonTypeInfo.Type == typeof(AddExpenseRequest) || context.JsonTypeInfo.Type == typeof(UpdateExpenseRequest))
        {
            schema.Required?.Remove("name");
            schema.Required?.Remove("amount");
        }

        return Task.CompletedTask;
    }
}