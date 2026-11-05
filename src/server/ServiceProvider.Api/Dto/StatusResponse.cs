namespace ServiceProvider.Api.Controllers;

/// <summary>Result of <c>GET /api/status</c>.</summary>
/// <param name="Version">Application version.</param>
/// <param name="Environment">Hosting environment name (Development, Production, ...).</param>
/// <param name="LastMigration">When the newest applied EF Core migration was created (UTC), or null for an empty database.</param>
public sealed record StatusResponse(string Version, string Environment, DateTimeOffset? LastMigration);