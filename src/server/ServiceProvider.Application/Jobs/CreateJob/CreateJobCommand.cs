namespace ServiceProvider.Application.Jobs.CreateJob;

/// <param name="Job">The new Job as typed. The owner is the signed-in Provider, never a value from the request.</param>
public sealed record CreateJobCommand(JobInput Job);