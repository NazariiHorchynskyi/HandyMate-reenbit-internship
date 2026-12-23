using System.Text.Json.Serialization;

namespace ServiceProvider.Api.Dto;

/// <summary>Body of <c>POST /api/notifications/read</c>.</summary>
/// <param name="Ids">Required: the ids of the cards shown on the screen. A body without it, with null, or with an id that is not a GUID is unreadable (<c>validation.failed</c>).</param>
public sealed record MarkNotificationsReadRequest([property: JsonRequired] IReadOnlyList<Guid> Ids);