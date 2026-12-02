namespace ServiceProvider.Application.Jobs.UpdateJob;

/// <param name="JobId">The Job to edit; only the signed-in Provider's own Jobs are found.</param>
/// <param name="Description">The description as typed: required, one line, up to 100 characters after trimming.</param>
/// <param name="Address">The address as typed: optional, the Customer address rules, up to 250 characters.</param>
/// <param name="Version">The <see cref="Domain.Jobs.Job.Version"/> the client read.</param>
public sealed record UpdateJobCommand(Guid JobId, string? Description, string? Address, int Version);