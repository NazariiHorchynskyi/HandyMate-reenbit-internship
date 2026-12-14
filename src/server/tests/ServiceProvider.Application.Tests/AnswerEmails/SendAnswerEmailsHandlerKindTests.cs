using Microsoft.Extensions.Logging;

using NSubstitute;

using ServiceProvider.Application.AnswerEmails;
using ServiceProvider.Application.Email;
using ServiceProvider.Application.Tests.Email;
using ServiceProvider.Domain.Invoices;

namespace ServiceProvider.Application.Tests.AnswerEmails;

/// <summary>
/// One pass over the Invoice's outbox and over the Estimate's (Design Note 5.10/5.11-T1, decision 9): the same sends, marks and
/// retry rules, through the log names of each kind. The Estimate keeps the names (and ids) it had before the Invoice's emails, which
/// are the keys of its alerts; the Invoice has its own. Logs hold ids only.
/// </summary>
public sealed class SendAnswerEmailsHandlerKindTests
{
    private const string Owner = "owner@example.com";
    private const string Comment = "Too much, sorry";
    private static readonly DateTimeOffset Now = new(2026, 11, 21, 18, 0, 0, TimeSpan.Zero);

    private readonly IAnswerEmailOutbox _outbox = Substitute.For<IAnswerEmailOutbox>();
    private readonly EventLogger _logger = new();
    private readonly List<EmailMessage> _sent = [];

    public static TheoryData<AnswerEmailKind> Kinds => new() { AnswerEmailKind.Estimate, AnswerEmailKind.Invoice };

    // The (id, name) of the sent, send failed, gave up, nothing to send and event failed logs of each kind.
    private static readonly Dictionary<AnswerEmailKind, Names> Published = new()
    {
        [AnswerEmailKind.Estimate] = new(new(2301, "EstimateAnswerEmailSent"), new(2302, "EstimateAnswerEmailSendFailed"), new(2303, "EstimateAnswerEmailGaveUp"), new(2305, "EstimateAnswerEmailNothingToSend"), new(2306, "EstimateAnswerEmailEventFailed")),
        [AnswerEmailKind.Invoice] = new(new(2311, "InvoiceAnswerEmailSent"), new(2312, "InvoiceAnswerEmailSendFailed"), new(2313, "InvoiceAnswerEmailGaveUp"), new(2315, "InvoiceAnswerEmailNothingToSend"), new(2316, "InvoiceAnswerEmailEventFailed")),
    };

    [Theory]
    [MemberData(nameof(Kinds))]
    public async Task A_sent_email_is_marked_sent_and_logged_under_the_name_of_its_kind_with_ids_only(AnswerEmailKind kind)
    {
        _outbox.Kind.Returns(kind);
        var (claimed, email) = Claim(attempt: 1);

        await Handler(_ => null).HandleAsync(CancellationToken.None);

        var message = Assert.Single(_sent);
        Assert.Equal(Owner, message.To);
        await _outbox.Received(1).MarkSentAsync(claimed, Now, Arg.Any<CancellationToken>());
        var entry = Assert.Single(_logger.Entries);
        Assert.Equal((Published[kind].Sent.Id, Published[kind].Sent.Value), (entry.Id, entry.Name));
        AssertIdsOnly(email);
    }

    [Theory]
    [MemberData(nameof(Kinds))]
    public async Task A_failed_try_is_logged_under_the_name_of_its_kind_and_the_third_one_gives_up(AnswerEmailKind kind)
    {
        _outbox.Kind.Returns(kind);
        var (second, email) = Claim(attempt: 2);

        await Handler(_ => new EmailSendException(EmailSendFailure.Unavailable, $"refused {Owner}: {Comment}")).HandleAsync(CancellationToken.None);
        var retry = Assert.Single(_logger.Entries);

        _logger.Entries.Clear();
        Claim(attempt: AnswerEmailPolicy.MaxTries, email);
        await Handler(_ => new EmailSendException(EmailSendFailure.Rejected, $"refused {Owner}: {Comment}")).HandleAsync(CancellationToken.None);
        var gaveUp = Assert.Single(_logger.Entries);

        Assert.Equal((Published[kind].SendFailed.Id, Published[kind].SendFailed.Value), (retry.Id, retry.Name));
        Assert.Equal((Published[kind].GaveUp.Id, Published[kind].GaveUp.Value), (gaveUp.Id, gaveUp.Name));
        await _outbox.Received(1).MarkRetryAsync(second, Now.AddMinutes(2), Arg.Any<CancellationToken>());
        AssertIdsOnly(email);
    }

    [Theory]
    [MemberData(nameof(Kinds))]
    public async Task An_event_gone_with_its_document_is_logged_under_the_name_of_its_kind_and_neither_sent_nor_marked(AnswerEmailKind kind)
    {
        _outbox.Kind.Returns(kind);
        var claimed = new ClaimedAnswerEvent(Guid.NewGuid(), 1);
        _outbox.ClaimDueAsync(Now, Arg.Any<CancellationToken>()).Returns([claimed]);
        _outbox.FindAsync(claimed.EventId, Arg.Any<CancellationToken>()).Returns((AnswerEmailToSend?)null);

        await Handler(_ => null).HandleAsync(CancellationToken.None);

        var entry = Assert.Single(_logger.Entries);
        Assert.Equal((Published[kind].NothingToSend.Id, Published[kind].NothingToSend.Value), (entry.Id, entry.Name));
        Assert.Empty(_sent);
        await _outbox.DidNotReceiveWithAnyArgs().MarkSentAsync(default!, default, default);
    }

    [Theory]
    [MemberData(nameof(Kinds))]
    public async Task A_mark_that_throws_is_logged_under_the_name_of_its_kind_with_the_event_id_and_the_type_only(AnswerEmailKind kind)
    {
        _outbox.Kind.Returns(kind);
        var (claimed, email) = Claim(attempt: 1);
        _outbox.MarkSentAsync(claimed, Arg.Any<DateTimeOffset>(), Arg.Any<CancellationToken>())
            .Returns(Task.FromException(new InvalidOperationException($"mark failed for {Owner}: {Comment}")));

        await Handler(_ => null).HandleAsync(CancellationToken.None);

        var entry = Assert.Single(_logger.Entries);
        Assert.Equal((Published[kind].EventFailed.Id, Published[kind].EventFailed.Value), (entry.Id, entry.Name));
        Assert.Contains(nameof(InvalidOperationException), entry.Text, StringComparison.Ordinal);
        AssertIdsOnly(email);
    }

    [Fact]
    public async Task An_Invoice_pass_logs_the_Invoice_and_not_an_Estimate()
    {
        _outbox.Kind.Returns(AnswerEmailKind.Invoice);
        var (_, email) = Claim(attempt: 1);

        await Handler(_ => null).HandleAsync(CancellationToken.None);

        var text = _logger.Text;
        Assert.Contains($"Invoice {email.DocumentId}", text, StringComparison.Ordinal);
        Assert.DoesNotContain("Estimate", text, StringComparison.Ordinal);
    }

    [Fact]
    public async Task An_Estimate_pass_keeps_its_text_with_the_Estimate_id()
    {
        _outbox.Kind.Returns(AnswerEmailKind.Estimate);
        var (_, email) = Claim(attempt: 1);

        await Handler(_ => null).HandleAsync(CancellationToken.None);

        Assert.Contains($"Estimate {email.DocumentId}", _logger.Text, StringComparison.Ordinal);
    }

    [Fact]
    public void The_log_names_are_the_published_keys()
    {
        Assert.Equal(
            ("EstimateAnswerEmailSent", "EstimateAnswerEmailSendFailed", "EstimateAnswerEmailGaveUp", "EstimateAnswerEmailNothingToSend", "EstimateAnswerEmailEventFailed"),
            (SendAnswerEmailsHandler.SentEventName, SendAnswerEmailsHandler.SendFailedEventName, SendAnswerEmailsHandler.GaveUpEventName, SendAnswerEmailsHandler.NothingToSendEventName, SendAnswerEmailsHandler.EventFailedEventName));
        Assert.Equal(
            ("InvoiceAnswerEmailSent", "InvoiceAnswerEmailSendFailed", "InvoiceAnswerEmailGaveUp", "InvoiceAnswerEmailNothingToSend", "InvoiceAnswerEmailEventFailed"),
            (SendAnswerEmailsHandler.InvoiceSentEventName, SendAnswerEmailsHandler.InvoiceSendFailedEventName, SendAnswerEmailsHandler.InvoiceGaveUpEventName, SendAnswerEmailsHandler.InvoiceNothingToSendEventName, SendAnswerEmailsHandler.InvoiceEventFailedEventName));
    }

    private (ClaimedAnswerEvent Claimed, AnswerEmailToSend Email) Claim(int attempt, AnswerEmailToSend? existing = null)
    {
        var data = InvoiceAnswerEmailTests.Data(InvoiceEventType.InvoiceRejected, Comment);
        var email = existing ?? new AnswerEmailToSend { EventId = data.EventId, DocumentId = data.InvoiceId, Message = new EmailMessage(data.To, "Subject", "<p>Body</p>", "Body") };
        var claimed = new ClaimedAnswerEvent(email.EventId, attempt);
        _outbox.ClaimDueAsync(Now, Arg.Any<CancellationToken>()).Returns([claimed]);
        _outbox.FindAsync(email.EventId, Arg.Any<CancellationToken>()).Returns(email);
        return (claimed, email);
    }

    private SendAnswerEmailsHandler Handler(Func<EmailMessage, Exception?> fail)
    {
        var sender = Substitute.For<IEmailSender>();
        sender.SendAsync(Arg.Any<EmailMessage>(), Arg.Any<CancellationToken>()).Returns(call =>
        {
            var message = call.Arg<EmailMessage>();
            if (fail(message) is { } exception)
            {
                return Task.FromException(exception);
            }

            _sent.Add(message);
            return Task.CompletedTask;
        });
        return new SendAnswerEmailsHandler(_outbox, sender, new FixedTimeProvider(Now), _logger);
    }

    // The ids are there; the address, the comment and the Customer name never are, not even from an exception's message.
    private void AssertIdsOnly(AnswerEmailToSend email)
    {
        Assert.Contains(email.EventId.ToString(), _logger.Text, StringComparison.Ordinal);
        foreach (var secret in new[] { Owner, "example.com", Comment, "Linda Brown" })
        {
            Assert.DoesNotContain(secret, _logger.Text, StringComparison.Ordinal);
        }
    }

    private sealed record Name(int Id, string Value);

    private sealed record Names(Name Sent, Name SendFailed, Name GaveUp, Name NothingToSend, Name EventFailed);

    private sealed record Entry(int Id, string? Name, string Text);

    // Records the event id and the event name of every message too, as the alerts key on them.
    private sealed class EventLogger : ILogger<SendAnswerEmailsHandler>
    {
        public List<Entry> Entries { get; } = [];

        public string Text => string.Join('\n', Entries.Select(entry => entry.Text));

        public IDisposable? BeginScope<TState>(TState state)
            where TState : notnull => null;

        public bool IsEnabled(LogLevel logLevel) => true;

        public void Log<TState>(LogLevel logLevel, EventId eventId, TState state, Exception? exception, Func<TState, Exception?, string> formatter)
        {
            ArgumentNullException.ThrowIfNull(formatter);

            var text = formatter(state, exception) + (exception is null ? string.Empty : "\n" + exception);
            Entries.Add(new Entry(eventId.Id, eventId.Name, text));
        }
    }
}