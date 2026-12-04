using Microsoft.Extensions.Logging;

namespace ServiceProvider.Api.Logging;

/// <summary>Wraps a log provider so the token of an Estimate's link never reaches it (<see cref="EstimateLinkTokenRedactor"/>). Stub: the tests fail until it is written.</summary>
internal sealed class RedactingLoggerProvider(ILoggerProvider inner) : ILoggerProvider, ISupportExternalScope
{
    public ILogger CreateLogger(string categoryName) => throw new NotImplementedException($"{inner} {categoryName}");

    public void SetScopeProvider(IExternalScopeProvider scopeProvider) => throw new NotImplementedException($"{inner} {scopeProvider}");

    public void Dispose() => inner.Dispose();
}