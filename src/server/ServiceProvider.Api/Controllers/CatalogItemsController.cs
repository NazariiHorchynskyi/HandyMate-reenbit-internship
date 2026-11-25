using Microsoft.AspNetCore.Mvc;

using ServiceProvider.Api.Dto;
using ServiceProvider.Api.Errors;
using ServiceProvider.Application.CatalogItems;
using ServiceProvider.Application.CatalogItems.CreateCatalogItem;
using ServiceProvider.Application.CatalogItems.DeleteCatalogItem;
using ServiceProvider.Application.CatalogItems.GetCatalogItem;
using ServiceProvider.Application.CatalogItems.ListCatalogItems;
using ServiceProvider.Application.CatalogItems.UpdateCatalogItem;

namespace ServiceProvider.Api.Controllers;

/// <summary>
/// My Items, the signed-in Provider's catalog (Story 2.4, Design Note 2.4-T1a/T1b). The owner is always the signed-in
/// Provider, from the access token: no route or body names a Provider.
/// </summary>
[ApiController]
[Route("api/catalog-items")]
public sealed class CatalogItemsController(
    CreateCatalogItemCommandHandler createCatalogItemHandler,
    GetCatalogItemQueryHandler getCatalogItemHandler,
    ListCatalogItemsQueryHandler listCatalogItemsHandler,
    UpdateCatalogItemCommandHandler updateCatalogItemHandler,
    DeleteCatalogItemCommandHandler deleteCatalogItemHandler) : ControllerBase
{
    private const string GetCatalogItemRoute = "GetCatalogItem";

    // The remarks stay on one line on purpose: a line break in them reaches openapi.json as \r\n on Windows
    // and \n on Linux, so the committed file would never match the CI build.
    /// <summary>Adds an item to the signed-in Provider's My Items (Story 2.4).</summary>
    /// <remarks>All four fields are required. The answer is <c>201</c> with the item (<c>version</c> 0) and its address in <c>Location</c>. Invalid fields return <c>validation.failed</c> with every field error at once (<c>catalog_item.*</c> codes, each on the field it belongs to), and nothing is saved. Names do not have to be unique.</remarks>
    [HttpPost(Name = "CreateCatalogItem")]
    [ProducesResponseType<CatalogItemResponse>(StatusCodes.Status201Created)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status400BadRequest, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status401Unauthorized, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status500InternalServerError, ApiProblems.ContentType)]
    public async Task<ActionResult<CatalogItemResponse>> PostAsync(CreateCatalogItemRequest request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);

        Response.Headers.CacheControl = "no-store";

        var result = await createCatalogItemHandler.HandleAsync(
            new CreateCatalogItemCommand(new CatalogItemInput(request.Name, request.UnitPrice, request.Type, request.TaxStatus)),
            cancellationToken);

        if (result.Status == CatalogItemChangeStatus.Saved)
        {
            var item = CatalogItemResponse.From(result.Item!);
            return CreatedAtRoute(GetCatalogItemRoute, new { id = item.Id }, item);
        }

        return ToActionResult(result);
    }

    /// <summary>Lists every item of the signed-in Provider's My Items (Story 2.4).</summary>
    /// <remarks>All of them in one answer, by name and then by id; the client sorts and searches them itself. There are no search or paging parameters. A Provider with no items gets an empty <c>items</c> list.</remarks>
    [HttpGet(Name = "ListCatalogItems")]
    [ProducesResponseType<CatalogItemListResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status401Unauthorized, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status500InternalServerError, ApiProblems.ContentType)]
    public async Task<ActionResult<CatalogItemListResponse>> ListAsync(CancellationToken cancellationToken)
    {
        Response.Headers.CacheControl = "no-store";

        var items = await listCatalogItemsHandler.HandleAsync(new ListCatalogItemsQuery(), cancellationToken);

        return CatalogItemListResponse.From(items);
    }

    /// <summary>Returns one item; only the signed-in Provider's own items (Story 2.4).</summary>
    /// <remarks>Another Provider's item returns the same <c>404 resource.not_found</c> as an id that does not exist: the response never confirms that an id exists. An id that is not a GUID matches no route (empty <c>404</c>).</remarks>
    [HttpGet("{id:guid}", Name = GetCatalogItemRoute)]
    [ProducesResponseType<CatalogItemResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status401Unauthorized, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status404NotFound, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status500InternalServerError, ApiProblems.ContentType)]
    public async Task<ActionResult<CatalogItemResponse>> GetAsync(Guid id, CancellationToken cancellationToken)
    {
        var item = await getCatalogItemHandler.HandleAsync(new GetCatalogItemQuery(id), cancellationToken);

        // Set for 404 too, so both answers look the same.
        Response.Headers.CacheControl = "no-store";

        return item is null
            ? ApiProblems.ToResult(ApiProblems.NotFound())
            : CatalogItemResponse.From(item);
    }

    /// <summary>Replaces every field of an item (Story 2.4).</summary>
    /// <remarks>Send the <c>version</c> last read; an older one returns <c>409 resource.changed_elsewhere</c> and the client reloads. The answer is the item with <c>version</c> raised by 1. Invalid fields return <c>validation.failed</c> with every field error at once; another Provider's item returns the same <c>404 resource.not_found</c> as a missing one.</remarks>
    [HttpPut("{id:guid}", Name = "UpdateCatalogItem")]
    [ProducesResponseType<CatalogItemResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status400BadRequest, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status401Unauthorized, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status404NotFound, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status409Conflict, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status500InternalServerError, ApiProblems.ContentType)]
    public async Task<ActionResult<CatalogItemResponse>> PutAsync(
        Guid id,
        UpdateCatalogItemRequest request,
        CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);

        Response.Headers.CacheControl = "no-store";

        var result = await updateCatalogItemHandler.HandleAsync(
            new UpdateCatalogItemCommand(
                id,
                new CatalogItemInput(request.Name, request.UnitPrice, request.Type, request.TaxStatus),
                request.Version),
            cancellationToken);

        return ToActionResult(result);
    }

    /// <summary>Deletes an item for good (Story 2.4); documents already created keep their own copies of the line.</summary>
    /// <remarks>No body and no <c>version</c>: an item edited on another device can still be deleted. The answer is <c>204</c>. An id that does not exist, was already deleted or belongs to another Provider returns the same <c>404 resource.not_found</c>; the client treats it as done and refreshes the list.</remarks>
    [HttpDelete("{id:guid}", Name = "DeleteCatalogItem")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status401Unauthorized, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status404NotFound, ApiProblems.ContentType)]
    [ProducesResponseType<ApiProblemDetails>(StatusCodes.Status500InternalServerError, ApiProblems.ContentType)]
    public async Task<IActionResult> DeleteAsync(Guid id, CancellationToken cancellationToken)
    {
        // Set for 404 too, so both answers look the same.
        Response.Headers.CacheControl = "no-store";

        var deleted = await deleteCatalogItemHandler.HandleAsync(new DeleteCatalogItemCommand(id), cancellationToken);

        return deleted ? NoContent() : ApiProblems.ToResult(ApiProblems.NotFound());
    }

    private static ActionResult<CatalogItemResponse> ToActionResult(CatalogItemChangeResult result) =>
        result.Status switch
        {
            CatalogItemChangeStatus.Saved => CatalogItemResponse.From(result.Item!),
            // The validator already uses the field names the client sent (name, unitPrice, type, taxStatus).
            CatalogItemChangeStatus.Invalid => ApiProblems.ToResult(ApiProblems.ValidationFailed(
                [.. result.Errors.Select(error => new ApiFieldError(error.Field, error.Code))])),
            CatalogItemChangeStatus.NotFound => ApiProblems.ToResult(ApiProblems.NotFound()),
            CatalogItemChangeStatus.ChangedElsewhere => ApiProblems.ToResult(ApiProblems.Conflict()),
            _ => throw new InvalidOperationException($"Unknown {nameof(CatalogItemChangeStatus)}: {result.Status}."),
        };
}