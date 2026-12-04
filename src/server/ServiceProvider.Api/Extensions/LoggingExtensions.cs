namespace ServiceProvider.Api.Extensions;

internal static class LoggingExtensions
{
    /// <summary>Wraps every log provider registered so far in <c>RedactingLoggerProvider</c>, so the token of an Estimate's link is not written (Design Note 4.7-T1, decision 6). Stub: changes nothing yet.</summary>
    public static IServiceCollection AddEstimateLinkTokenRedaction(this IServiceCollection services) => services;
}