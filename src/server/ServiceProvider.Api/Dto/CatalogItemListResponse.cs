using ServiceProvider.Application.CatalogItems;

namespace ServiceProvider.Api.Dto;

// The summary stays on one line on purpose: a line break reaches openapi.json as \r\n on Windows and \n on Linux.
/// <summary>Every item of the signed-in Provider's My Items (Story 2.4), in an object so later fields do not break the contract.</summary>
/// <param name="Items">The items; empty when there are none. The client sorts and searches them itself.</param>
/// <remarks>Stub (2.4-T1a): <see cref="From"/> is implemented in 2.4-T1b.</remarks>
public sealed record CatalogItemListResponse(IReadOnlyList<CatalogItemResponse> Items)
{
    public static CatalogItemListResponse From(IReadOnlyList<CatalogItemDetails> items) => throw new NotImplementedException();
}