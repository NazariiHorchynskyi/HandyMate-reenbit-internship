using System.Collections.Concurrent;

using Microsoft.Extensions.Logging;

namespace ServiceProvider.Api.Tests.TestSupport;

/// <summary>
/// Keeps every log message of the API (all categories), with the exception text, as a real log provider prints them,
/// so a test can check that no secret or personal value reaches the logs.
/// </summary>
internal sealed class RecordingLoggerProvider : ILoggerProvider
{
    private readonly ConcurrentQueue<string> _messages = new();

    public string Text => string.Join('\n', _messages);

    public ILogger CreateLogger(string categoryName) => new RecordingLogger(_messages, categoryName);

    public void Dispose()
    {
    }

    private sealed class RecordingLogger(ConcurrentQueue<string> messages, string categoryName) : ILogger
    {
        public IDisposable? BeginScope<TState>(TState state)
            where TState : notnull => null;

        public bool IsEnabled(LogLevel logLevel) => true;

        public void Log<TState>(LogLevel logLevel, EventId eventId, TState state, Exception? exception, Func<TState, Exception?, string> formatter)
        {
            ArgumentNullException.ThrowIfNull(formatter);

            messages.Enqueue($"{logLevel} {categoryName}: {formatter(state, exception)}");
            if (exception is not null)
            {
                messages.Enqueue(exception.ToString());
            }
        }
    }
}