namespace ServiceProvider.Application.Jobs;

/// <summary>Builds the link to a Job's page for the Provider (Story 6.6, Design Note 6.6-T1): <c>{Client:BaseUrl}/jobs/{jobId}</c>, no token.</summary>
public interface IJobLinkBuilder
{
    /// <summary>The page the Provider opens after signing in; the address comes only from configuration, never from the request.</summary>
    Uri JobPageLink(Guid jobId);
}