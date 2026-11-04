namespace ServiceProvider.Application.Status;

public sealed record StatusResult(string Version, string Environment, DateTimeOffset? LastMigration);