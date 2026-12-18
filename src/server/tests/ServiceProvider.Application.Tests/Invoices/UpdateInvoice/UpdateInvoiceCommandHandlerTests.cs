using NSubstitute;

using ServiceProvider.Application.Estimates;
using ServiceProvider.Application.Invoices;
using ServiceProvider.Application.Invoices.UpdateInvoice;
using ServiceProvider.Application.Providers;
using ServiceProvider.Application.Realtime;
using ServiceProvider.Application.Tests.Jobs;
using ServiceProvider.Domain.CatalogItems;
using ServiceProvider.Domain.Invoices;

namespace ServiceProvider.Application.Tests.Invoices.UpdateInvoice;

/// <summary>
/// The live-update hint of an Invoice edit (Story 6.7, live updates T1, section 2): one <c>VersionChanged</c> with the saved version
/// after the save; nothing for a refused edit or a lost save. The edit itself is covered by the Api tests of Story 5.7.
/// </summary>
public sealed class UpdateInvoiceCommandHandlerTests
{
    private static readonly DateTimeOffset UtcNow = new(2026, 12, 4, 5, 0, 0, TimeSpan.Zero);
    private static readonly EstimateItemInput Labor = new("Labor", 80.5m, CatalogItemType.Service, false, 1);

    private readonly IInvoiceRepository _repository = Substitute.For<IInvoiceRepository>();
    private readonly IProviderRepository _providerRepository = Substitute.For<IProviderRepository>();
    private readonly IInvoiceReader _reader = Substitute.For<IInvoiceReader>();
    private readonly ICurrentProvider _currentProvider = Substitute.For<ICurrentProvider>();
    private readonly IRealtimePublisher _realtime = Substitute.For<IRealtimePublisher>();
    private readonly UpdateInvoiceCommandHandler _handler;
    private readonly Invoice _invoice;

    public UpdateInvoiceCommandHandlerTests()
    {
        var (provider, job, invoice) = JobWithDocuments.PendingInvoiceOf(UtcNow.AddDays(-1));
        _invoice = invoice;
        _currentProvider.ProviderId.Returns(provider.Id);
        _providerRepository.FindAsync(provider.Id, Arg.Any<CancellationToken>()).Returns(provider);
        _repository.FindAsync(invoice.Id, Arg.Any<CancellationToken>()).Returns(invoice);
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(InvoiceSaveResult.Saved);
        _reader.GetAsync(invoice.Id, Arg.Any<CancellationToken>()).Returns(new InvoiceDetails(
            invoice.Id, job.Id, "I-0001", InvoiceStatus.Pending, new DateOnly(2026, 12, 3), "Read back", null, null, "Fix kitchen sink",
            80.5m, null, null, null, 80.5m, 1, [], new DocumentCompany(null, null, [], null)));
        _handler = new UpdateInvoiceCommandHandler(
            _repository, _providerRepository, _reader, _currentProvider, new FixedTimeProvider(UtcNow), _realtime);
    }

    [Fact]
    public async Task A_saved_edit_sends_one_VersionChanged_with_the_saved_version()
    {
        var result = await _handler.HandleAsync(new UpdateInvoiceCommand(_invoice.Id, [Labor], 0), CancellationToken.None);

        Assert.Equal(UpdateInvoiceStatus.Changed, result.Status);
        await _realtime.Received(1).VersionChangedAsync(RealtimeDocumentKind.Invoice, _invoice.Id, 1, Arg.Any<CancellationToken>());
        Assert.Single(_realtime.ReceivedCalls());
    }

    [Fact]
    public async Task A_refused_edit_sends_nothing()
    {
        await _handler.HandleAsync(new UpdateInvoiceCommand(Guid.NewGuid(), [Labor], 0), CancellationToken.None);
        await _handler.HandleAsync(new UpdateInvoiceCommand(_invoice.Id, [Labor], 3), CancellationToken.None);
        await _handler.HandleAsync(new UpdateInvoiceCommand(_invoice.Id, [], 0), CancellationToken.None);

        Assert.Empty(_realtime.ReceivedCalls());
    }

    [Fact]
    public async Task A_lost_save_sends_nothing()
    {
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(InvoiceSaveResult.ChangedElsewhere);

        var result = await _handler.HandleAsync(new UpdateInvoiceCommand(_invoice.Id, [Labor], 0), CancellationToken.None);

        Assert.Equal(UpdateInvoiceStatus.ChangedElsewhere, result.Status);
        Assert.Empty(_realtime.ReceivedCalls());
    }
}