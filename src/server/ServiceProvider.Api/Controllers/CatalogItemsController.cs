using Microsoft.AspNetCore.Mvc;

using ServiceProvider.Api.Dto;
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
/// <remarks>
/// Stub (2.4-T1a): every action answers <c>501</c>. 2.4-T1b implements them and adds the response types and remarks for
/// <c>openapi.json</c>.
/// </remarks>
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

    /// <summary>Adds an item to the signed-in Provider's My Items (Story 2.4).</summary>
    [HttpPost(Name = "CreateCatalogItem")]
    public Task<ActionResult<CatalogItemResponse>> PostAsync(CreateCatalogItemRequest request, CancellationToken cancellationToken) =>
        Task.FromResult<ActionResult<CatalogItemResponse>>(NotImplementedYet());

    /// <summary>Lists every item of the signed-in Provider's My Items (Story 2.4).</summary>
    [HttpGet(Name = "ListCatalogItems")]
    public Task<ActionResult<CatalogItemListResponse>> ListAsync(CancellationToken cancellationToken) =>
        Task.FromResult<ActionResult<CatalogItemListResponse>>(NotImplementedYet());

    /// <summary>Returns one item; only the signed-in Provider's own items (Story 2.4).</summary>
    [HttpGet("{id:guid}", Name = GetCatalogItemRoute)]
    public Task<ActionResult<CatalogItemResponse>> GetAsync(Guid id, CancellationToken cancellationToken) =>
        Task.FromResult<ActionResult<CatalogItemResponse>>(NotImplementedYet());

    /// <summary>Replaces every field of an item (Story 2.4).</summary>
    [HttpPut("{id:guid}", Name = "UpdateCatalogItem")]
    public Task<ActionResult<CatalogItemResponse>> PutAsync(
        Guid id,
        UpdateCatalogItemRequest request,
        CancellationToken cancellationToken) =>
        Task.FromResult<ActionResult<CatalogItemResponse>>(NotImplementedYet());

    /// <summary>Deletes an item for good (Story 2.4); documents already created keep their own copies of the line.</summary>
    [HttpDelete("{id:guid}", Name = "DeleteCatalogItem")]
    public Task<IActionResult> DeleteAsync(Guid id, CancellationToken cancellationToken) =>
        Task.FromResult<IActionResult>(NotImplementedYet());

    private ObjectResult NotImplementedYet()
    {
        // Keeps the constructor contract without a "parameter is unread" warning until 2.4-T1b uses the handlers.
        _ = (createCatalogItemHandler, getCatalogItemHandler, listCatalogItemsHandler, updateCatalogItemHandler, deleteCatalogItemHandler);
        return StatusCode(StatusCodes.Status501NotImplemented, null);
    }
}