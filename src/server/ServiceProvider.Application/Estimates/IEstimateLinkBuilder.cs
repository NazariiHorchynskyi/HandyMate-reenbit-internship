namespace ServiceProvider.Application.Estimates;

/// <summary>Builds the full link of an Estimate's page for the Customer (Story 4.6, Design Note 4.6-T1): <c>{Client:BaseUrl}/e/{token}</c>, built in 4.7.</summary>
public interface IEstimateLinkBuilder
{
    /// <summary>The page the Customer opens; the address comes only from configuration, never from the request.</summary>
    Uri EstimatePageLink(string token);
}