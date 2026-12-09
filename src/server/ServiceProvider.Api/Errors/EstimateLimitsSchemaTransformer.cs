using System.Globalization;
using System.Reflection;

using Microsoft.AspNetCore.OpenApi;
using Microsoft.OpenApi;

using ServiceProvider.Api.Dto;
using ServiceProvider.Domain.Estimates;

namespace ServiceProvider.Api.Errors;

/// <summary>
/// Publishes the Line item limits of a new, edited or revised Estimate (Design Note 4.2-T1) and of a new Invoice (Design Note 5.2-T1) from <see cref="EstimateRules"/>: 1 to
/// <see cref="EstimateRules.MaxItems"/> items and a quantity from 1 to <see cref="EstimateRules.QuantityMax"/>. The client
/// builds its texts from them (<c>npm run api:generate</c> writes <c>api-limits.ts</c>), so a new limit reaches it with the contract.
/// </summary>
internal sealed class EstimateLimitsSchemaTransformer : IOpenApiSchemaTransformer
{
    public Task TransformAsync(OpenApiSchema schema, OpenApiSchemaTransformerContext context, CancellationToken cancellationToken)
    {
        if (context.JsonPropertyInfo?.AttributeProvider is not PropertyInfo property)
        {
            return Task.CompletedTask;
        }

        if ((property.DeclaringType == typeof(CreateEstimateRequest) && property.Name == nameof(CreateEstimateRequest.Items))
            || (property.DeclaringType == typeof(UpdateEstimateRequest) && property.Name == nameof(UpdateEstimateRequest.Items))
            || (property.DeclaringType == typeof(ReviseEstimateRequest) && property.Name == nameof(ReviseEstimateRequest.Items))
            || (property.DeclaringType == typeof(CreateInvoiceRequest) && property.Name == nameof(CreateInvoiceRequest.Items)))
        {
            schema.MinItems = 1;
            schema.MaxItems = EstimateRules.MaxItems;
        }
        else if (property.DeclaringType == typeof(LineItemRequest) && property.Name == nameof(LineItemRequest.Quantity))
        {
            schema.Minimum = 1.ToString(CultureInfo.InvariantCulture);
            schema.Maximum = EstimateRules.QuantityMax.ToString(CultureInfo.InvariantCulture);
        }

        return Task.CompletedTask;
    }
}