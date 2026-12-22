using NSubstitute;

using ServiceProvider.Application.Invoices;
using ServiceProvider.Application.Invoices.GenerateInvoiceLink;
using ServiceProvider.Application.Realtime;

namespace ServiceProvider.Application.Tests.Invoices.GenerateInvoiceLink;

/// <summary>
/// The live-update hint of Generate link (Story 6.7, live updates T3, section 2, decision 7): one <c>DocumentChanged</c>
/// <c>LinkGenerated</c> with the version unchanged, only after a save; nothing when the link already works (nothing is saved), for a
/// refused Generate or a lost save (a double tap: the other tap sent it).
/// </summary>
public sealed partial class GenerateInvoiceLinkCommandHandlerTests
{
    [Fact]
    public async Task A_saved_link_sends_one_DocumentChanged_LinkGenerated_with_the_version_unchanged()
    {
        await _handler.HandleAsync(new GenerateInvoiceLinkCommand(_invoice!.Id), CancellationToken.None);

        await _realtime.Received(1).DocumentChangedAsync(
            new RealtimeDocumentChange(
                RealtimeDocumentKind.Invoice, _invoice.Id, _invoice.JobId, _invoice.ProviderId, DocumentChange.LinkGenerated, 0),
            Arg.Any<CancellationToken>());
        Assert.Single(_realtime.ReceivedCalls());
    }

    [Fact]
    public async Task A_link_that_already_works_sends_nothing()
    {
        _invoice!.GenerateLink(UtcNow.AddDays(-1));

        await _handler.HandleAsync(new GenerateInvoiceLinkCommand(_invoice.Id), CancellationToken.None);

        Assert.Empty(_realtime.ReceivedCalls());
    }

    [Fact]
    public async Task A_refused_Generate_or_a_lost_save_sends_nothing()
    {
        _invoice = null;
        await _handler.HandleAsync(new GenerateInvoiceLinkCommand(Guid.NewGuid()), CancellationToken.None);
        _invoice = NewPendingInvoice();
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(InvoiceSaveResult.ChangedElsewhere);
        await _handler.HandleAsync(new GenerateInvoiceLinkCommand(_invoice.Id), CancellationToken.None);

        Assert.Empty(_realtime.ReceivedCalls());
    }
}