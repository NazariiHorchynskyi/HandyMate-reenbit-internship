using Microsoft.Extensions.Logging;

namespace ServiceProvider.Infrastructure.Tests;

/// <summary>
/// Records every log call with its level (<see cref="Entries"/>), and every message and exception text as a real log
/// provider prints them (<see cref="Messages"/>, <see cref="Text"/>), so a leaking value cannot hide.
/// </summary>
internal sealed class ListLogger<T> : ILogger<T>
{
    /// <summary>One entry per log call: the level and the formatted message.</summary>
    public List<(LogLevel Level, string Message)> Entries { get; } = [];

    /// <summary>Every formatted message, and the exception text after it when there is one.</summary>
    public List<string> Messages { get; } = [];

    public string Text => string.Join('\n', Messages);

    public IDisposable? BeginScope<TState>(TState state)
        where TState : notnull => null;

    public bool IsEnabled(LogLevel logLevel) => true;

    public void Log<TState>(
        LogLevel logLevel,
        EventId eventId,
        TState state,
        Exception? exception,
        Func<TState, Exception?, string> formatter)
    {
        ArgumentNullException.ThrowIfNull(formatter);

        var message = formatter(state, exception);
        Entries.Add((logLevel, message));
        Messages.Add(message);
        if (exception is not null)
        {
            Messages.Add(exception.ToString());
        }
    }
}
