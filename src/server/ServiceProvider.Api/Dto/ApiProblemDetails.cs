using System.Text.Json.Serialization;

using ServiceProvider.Domain.Invoices;

namespace ServiceProvider.Api.Dto;

/// <summary>Error body (RFC 9457 problem details) with the stable <see cref="Errors.ErrorCodes"/> code. Nothing else is exposed.</summary>
/// <param name="Type">URI identifying the problem type.</param>
/// <param name="Title">Short, human-readable summary.</param>
/// <param name="Status">HTTP status code.</param>
/// <param name="Code">Stable machine-readable error code.</param>
/// <param name="Errors">Errors of single request fields, so a form can show each one under its field. Omitted when there are none.</param>
/// <param name="Duplicate">The other Customer that has a phone number being saved (<c>customer.duplicate_phone</c>). Omitted otherwise.</param>
/// <param name="Answer">The Customer's saved answer of an Estimate answered already (<c>estimate.already_answered</c>). Omitted otherwise.</param>
/// <param name="InvoiceAnswer">The Customer's saved answer of an Invoice answered already (<c>invoice.already_answered</c>). Omitted otherwise.</param>
public sealed record ApiProblemDetails(
    string Type,
    string Title,
    [property: JsonNumberHandling(JsonNumberHandling.Strict)] int Status,
    string Code,
    IReadOnlyList<ApiFieldError>? Errors = null,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] ApiDuplicateCustomer? Duplicate = null,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] ApiEstimateAnswer? Answer = null,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] ApiInvoiceAnswer? InvoiceAnswer = null)
{
    /// <summary>Errors of single request fields, so a form can show each one under its field. Omitted when there are none.</summary>
    /// <remarks>Only for input format errors; never for an existing email or wrong credentials (D6).</remarks>
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public IReadOnlyList<ApiFieldError>? Errors { get; init; } = Errors is { Count: > 0 } ? Errors : null;
}

/// <summary>The other Customer that has a phone number being saved, so the form can name and open it.</summary>
/// <param name="Id">The other Customer's id.</param>
/// <param name="Name">The other Customer's name. Only the same Provider's Customers are ever named.</param>
public sealed record ApiDuplicateCustomer(Guid Id, string Name);

/// <summary>The Customer's saved answer of an Estimate: <c>approvedOn</c>, or <c>notApprovedOn</c> with <c>customerComment</c>.</summary>
/// <param name="ApprovedOn">The day the Customer approved it, in the Provider's time zone; null for a rejection.</param>
/// <param name="NotApprovedOn">The day the Customer rejected it, in the Provider's time zone; null for an approval.</param>
/// <param name="CustomerComment">The comment of the rejection; null for an approval.</param>
public sealed record ApiEstimateAnswer(DateOnly? ApprovedOn, DateOnly? NotApprovedOn, string? CustomerComment);

/// <summary>The Customer's saved answer of an Invoice: <c>paidOn</c> with <c>paymentMethod</c>, or <c>rejectedOn</c> with <c>customerComment</c>.</summary>
/// <param name="PaidOn">The day the Customer paid, in the Provider's time zone; null for a rejection.</param>
/// <param name="PaymentMethod"><c>Online</c> (the Customer paid through the link) or <c>Cash</c> (the Provider recorded it); null for a rejection (BUG-058).</param>
/// <param name="RejectedOn">The day the Customer rejected it, in the Provider's time zone; null for a payment.</param>
/// <param name="CustomerComment">The comment of the rejection, only while <c>rejectedOn</c> is set; else null.</param>
public sealed record ApiInvoiceAnswer(
    DateOnly? PaidOn,
    [property: JsonConverter(typeof(JsonStringEnumConverter<PaymentMethod>))] PaymentMethod? PaymentMethod,
    DateOnly? RejectedOn,
    string? CustomerComment);

/// <summary>An error of one request field.</summary>
/// <param name="Field">Request field name as sent by the client, e.g. <c>password</c>.</param>
/// <param name="Code">Stable machine-readable error code.</param>
public sealed record ApiFieldError(string Field, string Code);