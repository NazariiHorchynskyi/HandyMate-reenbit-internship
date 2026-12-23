using Microsoft.AspNetCore.Mvc;

using ServiceProvider.Api.Dto;
using ServiceProvider.Api.Errors;
using ServiceProvider.Application.Customers;
using ServiceProvider.Application.Customers.ArchiveCustomer;
using ServiceProvider.Application.Customers.CreateCustomer;
using ServiceProvider.Application.Customers.DeleteCustomer;
using ServiceProvider.Application.Customers.GetCustomer;
using ServiceProvider.Application.Customers.ListCustomers;
using ServiceProvider.Application.Customers.RestoreCustomer;
using ServiceProvider.Application.Customers.UpdateCustomer;

namespace ServiceProvider.Api.Controllers;

/// <summary>
/// The Customer card (Story 2.1, P-10, Design Note 2.1-T2). The owner is always the signed-in Provider, from the access
/// token: no route or body names a Provider. A Customer is archived and restored, or deleted while they have no Jobs
/// (Story 2.3).
/// </summary>
[ApiController]
[Route("api/customers")]
public sealed class CustomersController(
    CreateCustomerCommandHandler createCustomerHandler,
    GetCustomerQueryHandler getCustomerHandler,
    ListCustomersQueryHandler listCustomersHandler,
    UpdateCustomerCommandHandler updateCustomerHandler,
    ArchiveCustomerCommandHandler archiveCustomerHandler,
    RestoreCustomerCommandHandler restoreCustomerHandler,
    DeleteCustomerCommandHandler deleteCustomerHandler) : ControllerBase
{
    private const string GetCustomerRoute = "GetCustomer";

    // The remarks stay on one line on purpose: a line break in them reaches openapi.json as \r\n on Windows
    // and \n on Linux, so the committed file would never match the CI build.
    /// <summary>Creates a Customer card for the signed-in Provider (Story 2.1, P-10).</summary>
    /// <remarks>Only <c>name</c> and <c>email</c> are required. The answer is <c>201</c> with the card (<c>version</c> 0) and its address in <c>Location</c>. Invalid fields return <c>validation.failed</c> with every field error at once (<c>customer.*</c> codes, each on the field it belongs to, e.g. <c>phones[1]</c> or <c>addresses[0].otherLabel</c>), and nothing is saved. If another Customer of the Provider has one of the phone numbers, nothing is saved and the answer is <c>409 customer.duplicate_phone</c> with that Customer in <c>duplicate</c> (id and name); send the same body with <c>saveAnyway</c> true to save it anyway.</remarks>
    [HttpPost(Name = "CreateCustomer")]
    [ProducesResponseType<CustomerResponse>(StatusCodes.Status201Created)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status400BadRequest, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status401Unauthorized, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status409Conflict, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status500InternalServerError, ApiProblems.ContentType)]
    public async Task<ActionResult<CustomerResponse>> PostAsync(CreateCustomerRequest request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);

        // Personal data must not be stored by browsers or proxies, on any answer.
        Response.Headers.CacheControl = "no-store";

        var result = await createCustomerHandler.HandleAsync(
            new CreateCustomerCommand(ToCard(
                request.Name,
                request.Email,
                request.Phones,
                request.Addresses,
                request.OnSiteContactName,
                request.OnSiteContactPhone,
                request.PrivateNotes),
                request.SaveAnyway),
            cancellationToken);

        if (result.Status == CustomerChangeStatus.Saved)
        {
            var customer = CustomerResponse.From(result.Customer!);
            return CreatedAtRoute(GetCustomerRoute, new { id = customer.Id }, customer);
        }

        return ToActionResult(result);
    }

    /// <summary>Lists the signed-in Provider's active or archived Customers, A to Z by name, with the archived count (Stories 2.2, 2.3 and 3.2).</summary>
    /// <remarks>Without <c>archived</c>, or with <c>archived=false</c>, only the active Customers; with <c>archived=true</c>, only the archived ones. All of them in one answer: the id, the name, the email, every phone and the first Address. The On-site contact and the private notes are never included. Names are ordered ignoring case, and equal names by id. There are no search or paging parameters: the client sorts and searches these rows itself. A Provider with no matching Customers gets an empty <c>items</c> list. Every answer carries <c>archivedCount</c>, the number of the Provider's archived Customers, whatever <c>archived</c> says. A value of <c>archived</c> that is not a boolean returns <c>400 validation.failed</c>.</remarks>
    /// <param name="archived">False (the default) for the active Customers, true for the archived ones.</param>
    /// <param name="cancellationToken">Cancels the read when the request is aborted.</param>
    [HttpGet(Name = "ListCustomers")]
    [ProducesResponseType<CustomerListResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status400BadRequest, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status401Unauthorized, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status500InternalServerError, ApiProblems.ContentType)]
    public async Task<ActionResult<CustomerListResponse>> ListAsync(
        [FromQuery] bool archived = false,
        CancellationToken cancellationToken = default)
    {
        // Personal data must not be stored by browsers or proxies.
        Response.Headers.CacheControl = "no-store";

        var list = await listCustomersHandler.HandleAsync(new ListCustomersQuery(archived), cancellationToken);

        return CustomerListResponse.From(list);
    }

    /// <summary>Returns a Customer card with its private notes; only the signed-in Provider's own Customers (Story 2.1).</summary>
    /// <remarks>Another Provider's Customer returns the same <c>404 resource.not_found</c> as an id that does not exist: the response never confirms that an id exists. An id that is not a GUID matches no route (empty <c>404</c>).</remarks>
    [HttpGet("{id:guid}", Name = GetCustomerRoute)]
    [ProducesResponseType<CustomerResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status401Unauthorized, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status404NotFound, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status500InternalServerError, ApiProblems.ContentType)]
    public async Task<ActionResult<CustomerResponse>> GetAsync(Guid id, CancellationToken cancellationToken)
    {
        var customer = await getCustomerHandler.HandleAsync(new GetCustomerQuery(id), cancellationToken);

        // Set for 404 too, so both answers look the same.
        Response.Headers.CacheControl = "no-store";

        return customer is null
            ? ApiProblems.ToResult(ApiProblems.NotFound())
            : CustomerResponse.From(customer);
    }

    /// <summary>Replaces the whole Customer card (Story 2.1, P-10).</summary>
    /// <remarks>Send the <c>version</c> last read; an older one returns <c>409 resource.changed_elsewhere</c> and the client reloads. If another Customer of the Provider (never this one) has one of the phone numbers, nothing is saved and the answer is <c>409 customer.duplicate_phone</c> with that Customer in <c>duplicate</c>; send the same body with <c>saveAnyway</c> true to save it anyway. The phone and Address lists are replaced in the order sent, and an optional field left out is cleared. A new name or first phone also raises the <c>version</c> of the open Estimates and Invoices of the Customer's Jobs, which show them. The answer is the card with <c>version</c> raised by 1. Invalid fields return <c>validation.failed</c> with every field error at once; another Provider's Customer returns the same <c>404 resource.not_found</c> as a missing one. An archive or a restore raises <c>version</c> too, so a form opened before one gets <c>409 resource.changed_elsewhere</c>. An archived Customer is not refused: the client does not offer Edit for it.</remarks>
    [HttpPut("{id:guid}", Name = "UpdateCustomer")]
    [ProducesResponseType<CustomerResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status400BadRequest, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status401Unauthorized, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status404NotFound, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status409Conflict, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status500InternalServerError, ApiProblems.ContentType)]
    public async Task<ActionResult<CustomerResponse>> PutAsync(
        Guid id,
        UpdateCustomerRequest request,
        CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);

        // Personal data must not be stored by browsers or proxies, on any answer.
        Response.Headers.CacheControl = "no-store";

        var result = await updateCustomerHandler.HandleAsync(
            new UpdateCustomerCommand(
                id,
                ToCard(
                    request.Name,
                    request.Email,
                    request.Phones,
                    request.Addresses,
                    request.OnSiteContactName,
                    request.OnSiteContactPhone,
                    request.PrivateNotes),
                request.Version,
                request.SaveAnyway),
            cancellationToken);

        return ToActionResult(result);
    }

    /// <summary>Archives a Customer (Story 2.3): it stays readable by id and cannot be edited until restored.</summary>
    /// <remarks>No body and no <c>version</c>. The answer is <c>200</c> with the card (<c>archivedAt</c> set, <c>version</c> raised by 1). Archiving an archived Customer is safe: <c>200</c> with the same card and version, nothing saved. A save that lost a race returns <c>409 resource.changed_elsewhere</c>. Another Provider's Customer returns the same <c>404 resource.not_found</c> as a missing one.</remarks>
    [HttpPost("{id:guid}/archive", Name = "ArchiveCustomer")]
    [ProducesResponseType<CustomerResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status401Unauthorized, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status404NotFound, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status409Conflict, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status500InternalServerError, ApiProblems.ContentType)]
    public async Task<ActionResult<CustomerResponse>> ArchiveAsync(Guid id, CancellationToken cancellationToken)
    {
        // Personal data must not be stored by browsers or proxies, on any answer.
        Response.Headers.CacheControl = "no-store";

        return ToActionResult(await archiveCustomerHandler.HandleAsync(new ArchiveCustomerCommand(id), cancellationToken));
    }

    /// <summary>Restores an archived Customer (Story 2.3): it is active again and can be edited.</summary>
    /// <remarks>No body and no <c>version</c>. The answer is <c>200</c> with the card (<c>archivedAt</c> null, <c>version</c> raised by 1). Restoring an active Customer is safe: <c>200</c> with the same card and version, nothing saved. A save that lost a race returns <c>409 resource.changed_elsewhere</c>. Another Provider's Customer returns the same <c>404 resource.not_found</c> as a missing one.</remarks>
    [HttpPost("{id:guid}/restore", Name = "RestoreCustomer")]
    [ProducesResponseType<CustomerResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status401Unauthorized, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status404NotFound, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status409Conflict, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status500InternalServerError, ApiProblems.ContentType)]
    public async Task<ActionResult<CustomerResponse>> RestoreAsync(Guid id, CancellationToken cancellationToken)
    {
        // Personal data must not be stored by browsers or proxies, on any answer.
        Response.Headers.CacheControl = "no-store";

        return ToActionResult(await restoreCustomerHandler.HandleAsync(new RestoreCustomerCommand(id), cancellationToken));
    }

    /// <summary>Deletes an active Customer who has no Jobs, for good (Story 2.3).</summary>
    /// <remarks>No body and no <c>version</c>: only a Job or an archive stops the delete, never a change of the details. The answer is <c>204</c>; the phones and Addresses go with the Customer. A Customer with a Job, in any status, is <c>409 customer.cannot_be_deleted</c>, also when the Job was added at the same moment: nothing is deleted, and they can only be archived. An archived Customer, with or without Jobs, is the same <c>409 customer.cannot_be_deleted</c>: nothing is deleted. A Customer that does not exist, was already deleted, or belongs to another Provider returns the same <c>404 resource.not_found</c>.</remarks>
    [HttpDelete("{id:guid}", Name = "DeleteCustomer")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status401Unauthorized, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status404NotFound, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status409Conflict, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status500InternalServerError, ApiProblems.ContentType)]
    public async Task<IActionResult> DeleteAsync(Guid id, CancellationToken cancellationToken)
    {
        // The same on every answer, as on the other Customer endpoints.
        Response.Headers.CacheControl = "no-store";

        return await deleteCustomerHandler.HandleAsync(new DeleteCustomerCommand(id), cancellationToken) switch
        {
            CustomerDeleteStatus.Deleted => NoContent(),
            CustomerDeleteStatus.NotFound => ApiProblems.ToResult(ApiProblems.NotFound()),
            CustomerDeleteStatus.CannotBeDeleted => ApiProblems.ToResult(ApiProblems.CustomerCannotBeDeleted()),
            var status => throw new InvalidOperationException($"Unknown {nameof(CustomerDeleteStatus)}: {status}."),
        };
    }

    private static CustomerCardInput ToCard(
        string? name,
        string? email,
        IReadOnlyList<string?>? phones,
        IReadOnlyList<CustomerAddressRequest?>? addresses,
        string? onSiteContactName,
        string? onSiteContactPhone,
        string? privateNotes) =>
        new(
            name,
            email,
            phones,
            addresses?.Select(address => address is null
                ? null
                : new CustomerAddressCardInput(address.Text, address.Label, address.OtherLabel)).ToList(),
            onSiteContactName,
            onSiteContactPhone,
            privateNotes);

    private static ActionResult<CustomerResponse> ToActionResult(CustomerChangeResult result) =>
        result.Status switch
        {
            CustomerChangeStatus.Saved => CustomerResponse.From(result.Customer!),
            // The validator already uses the field names the client sent (name, phones[1], addresses[0].label, ...).
            CustomerChangeStatus.Invalid => ApiProblems.ToResult(ApiProblems.ValidationFailed(
                [.. result.Errors.Select(error => new ApiFieldError(error.Field, error.Code))])),
            CustomerChangeStatus.NotFound => ApiProblems.ToResult(ApiProblems.NotFound()),
            CustomerChangeStatus.ChangedElsewhere => ApiProblems.ToResult(ApiProblems.Conflict()),
            CustomerChangeStatus.DuplicatePhone => ApiProblems.ToResult(ApiProblems.DuplicatePhone(
                new ApiDuplicateCustomer(result.Duplicate!.Id, result.Duplicate.Name))),
            _ => throw new InvalidOperationException($"Unknown {nameof(CustomerChangeStatus)}: {result.Status}."),
        };
}