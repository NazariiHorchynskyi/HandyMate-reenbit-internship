using NSubstitute;

using ServiceProvider.Application.Invoices;
using ServiceProvider.Application.Invoices.ReviseInvoice;
using ServiceProvider.Application.Realtime;
using ServiceProvider.Domain.Invoices;

namespace ServiceProvider.Application.Tests.Invoices.ReviseInvoice;

/// <summary>
/// The live-update hint of a revise (Story 6.7, live updates T1, section 2): one <c>VersionChanged</c> with the saved version after
/// the save; nothing for a refused revise or a lost save.
/// </summary>
public sealed partial class ReviseInvoiceCommandHandlerTests
{
    [Fact]
    public async Task A_saved_revise_sends_one_VersionChanged_with_the_saved_version()
    {
        await _handler.HandleAsync(new ReviseInvoiceCommand(Guid.NewGuid(), [Labor, Valve], 1), CancellationToken.None);

        await _realtime.Received(1).VersionChangedAsync(RealtimeDocumentKind.Invoice, _invoice.Id, 2, Arg.Any<CancellationToken>());
        Assert.Single(_realtime.ReceivedCalls());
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

    [Fact]
    public async Task A_lost_save_sends_nothing()
    {
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(InvoiceSaveResult.ChangedElsewhere);

        await _handler.HandleAsync(new ReviseInvoiceCommand(Guid.NewGuid(), [Labor, Valve], 1), CancellationToken.None);

        Assert.Empty(_realtime.ReceivedCalls());
    }
}