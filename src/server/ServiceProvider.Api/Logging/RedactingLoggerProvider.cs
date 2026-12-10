using Microsoft.Extensions.Logging;

namespace ServiceProvider.Api.Logging;

/// <summary>
/// Wraps a log provider so the token of an Estimate's link never reaches it (<see cref="EstimateLinkTokenRedactor"/>): the message
/// and the text of every scope are redacted before the inner provider sees them. It covers a provider that prints the formatted
/// message (the console one); a provider that reads the structured values does not use the message, so it is not covered.
/// </summary>
internal sealed class RedactingLoggerProvider(ILoggerProvider inner) : ILoggerProvider, ISupportExternalScope
{
    public ILogger CreateLogger(string categoryName) => new RedactingLogger(inner.CreateLogger(categoryName));

    public void SetScopeProvider(IExternalScopeProvider scopeProvider)
    {
        if (inner is ISupportExternalScope supportsScope)
        {
            supportsScope.SetScopeProvider(new RedactingScopeProvider(scopeProvider));
        }
    }

    public void Dispose() => inner.Dispose();

    private sealed class RedactingLogger(ILogger inner) : ILogger
    {
        public IDisposable? BeginScope<TState>(TState state)
            where TState : notnull => inner.BeginScope(state);

        public bool IsEnabled(LogLevel logLevel) => inner.IsEnabled(logLevel);

        public void Log<TState>(LogLevel logLevel, EventId eventId, TState state, Exception? exception, Func<TState, Exception?, string> formatter)
        {
            ArgumentNullException.ThrowIfNull(formatter);

            inner.Log(logLevel, eventId, state, exception, (each, error) => EstimateLinkTokenRedactor.Redact(formatter(each, error)));
        }
    }

    private sealed class RedactingScopeProvider(IExternalScopeProvider inner) : IExternalScopeProvider
    {
        public void ForEachScope<TState>(Action<object?, TState> callback, TState state) =>
            inner.ForEachScope((scope, each) => callback(scope is null ? null : EstimateLinkTokenRedactor.Redact(scope.ToString()), each), state);

        public IDisposable Push(object? state) => inner.Push(state);
    }
}