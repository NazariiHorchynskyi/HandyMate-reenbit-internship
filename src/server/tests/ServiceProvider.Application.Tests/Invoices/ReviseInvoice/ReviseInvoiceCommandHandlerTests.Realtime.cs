using NSubstitute;

using ServiceProvider.Application.Invoices;
using ServiceProvider.Application.Invoices.ReviseInvoice;
using ServiceProvider.Application.Realtime;
using ServiceProvider.Domain.Invoices;

namespace ServiceProvider.Application.Tests.Invoices.ReviseInvoice;

/// <summary>
/// The live-update hint of a revise (Story 6.7, live updates T1 and T3, section 2): one <c>DocumentChanged</c> with the saved version after
/// the save, also when the read back fails; nothing for a refused revise (a lost save:
/// <c>A_save_that_lost_a_race_is_changed_elsewhere_and_is_not_repeated_or_read_back</c>).
/// </summary>
public sealed partial class ReviseInvoiceCommandHandlerTests
{
    [Fact]
    public async Task A_saved_revise_sends_one_DocumentChanged_with_the_saved_version()
    {
        await _handler.HandleAsync(new ReviseInvoiceCommand(Guid.NewGuid(), [Labor, Valve], 1), CancellationToken.None);

        await _realtime.Received(1).DocumentChangedAsync(
            new RealtimeDocumentChange(RealtimeDocumentKind.Invoice, _invoice.Id, _invoice.JobId, _invoice.ProviderId, DocumentChange.Revised, 2),
            Arg.Any<CancellationToken>());
        Assert.Single(_realtime.ReceivedCalls());
    }

    [Fact]
    public async Task A_saved_revise_sends_DocumentChanged_even_when_the_read_back_fails()
    {
        _reader.GetAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>()).Returns<InvoiceDetails?>(_ => throw new OperationCanceledException());

        await Assert.ThrowsAsync<OperationCanceledException>(
            () => _handler.HandleAsync(new ReviseInvoiceCommand(Guid.NewGuid(), [Labor, Valve], 1), CancellationToken.None));

        await _realtime.Received(1).DocumentChangedAsync(
            new RealtimeDocumentChange(RealtimeDocumentKind.Invoice, _invoice.Id, _invoice.JobId, _invoice.ProviderId, DocumentChange.Revised, 2),
            Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task A_refused_revise_sends_nothing()
    {
        await _handler.HandleAsync(new ReviseInvoiceCommand(Guid.NewGuid(), [Labor, Valve], 5), CancellationToken.None);
        await _handler.HandleAsync(new ReviseInvoiceCommand(Guid.NewGuid(), [], 1), CancellationToken.None);
        _status = InvoiceStatus.Paid;
        await _handler.HandleAsync(new ReviseInvoiceCommand(Guid.NewGuid(), [Labor, Valve], 1), CancellationToken.None);

        Assert.Empty(_realtime.ReceivedCalls());
    }
}