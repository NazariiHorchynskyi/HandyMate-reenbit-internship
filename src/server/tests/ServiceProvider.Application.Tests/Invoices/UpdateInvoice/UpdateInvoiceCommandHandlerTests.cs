using NSubstitute;

using ServiceProvider.Application.Estimates;
using ServiceProvider.Application.Invoices;
using ServiceProvider.Application.Invoices.UpdateInvoice;
using ServiceProvider.Application.Providers;
using ServiceProvider.Application.Realtime;
using ServiceProvider.Application.Tests.TestSupport;
using ServiceProvider.Domain.CatalogItems;
using ServiceProvider.Domain.Invoices;

namespace ServiceProvider.Application.Tests.Invoices.UpdateInvoice;

/// <summary>
/// The Invoice edit's handler with a Pending Invoice found and saved (Story 5.7); its live-update hint is in the <c>.Realtime</c> part.
/// The edit itself is covered by the Api tests of Story 5.7.
/// </summary>
public sealed partial class UpdateInvoiceCommandHandlerTests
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
}