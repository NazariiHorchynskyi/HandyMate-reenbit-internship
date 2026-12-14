using Microsoft.Extensions.Logging;

namespace ServiceProvider.Infrastructure.Tests.Email;

/// <summary>Records the message and the full exception text, as a real log provider prints them, so a leaking exception cannot hide.</summary>
internal sealed class ListLogger<T> : ILogger<T>
{
    public List<string> Messages { get; } = [];

    /// <summary>The event id of every log call: the id and the name are the keys of alerts and metrics.</summary>
    public List<EventId> EventIds { get; } = [];

    public string Text => string.Join('\n', Messages);

    public IDisposable? BeginScope<TState>(TState state)
        where TState : notnull => null;

    public bool IsEnabled(LogLevel logLevel) => true;

    public void Log<TState>(LogLevel logLevel, EventId eventId, TState state, Exception? exception, Func<TState, Exception?, string> formatter)
    {
        ArgumentNullException.ThrowIfNull(formatter);

        EventIds.Add(eventId);
        Messages.Add(formatter(state, exception));
        if (exception is not null)
        {
            Messages.Add(exception.ToString());
        }
    }
}