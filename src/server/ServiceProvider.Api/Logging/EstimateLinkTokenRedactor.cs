namespace ServiceProvider.Api.Logging;

/// <summary>
/// Hides the secret token of an Estimate's link in log text (Story 4.7, Design Note 4.7-T1, decision 6): the Customer's routes carry
/// it in the path, and the request log writes the path. <c>/api/public/estimates/{token}/version</c> is written as
/// <c>/api/public/estimates/{redacted}/version</c>. Stub: the tests fail until it is written.
/// </summary>
internal static class EstimateLinkTokenRedactor
{
    public const string Placeholder = "{redacted}";

    public static string Redact(string? text) => throw new NotImplementedException();
}