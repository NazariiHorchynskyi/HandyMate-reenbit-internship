using NSubstitute;

using ServiceProvider.Application.Invoices;
using ServiceProvider.Application.Invoices.DeleteInvoice;
using ServiceProvider.Application.Realtime;
using ServiceProvider.Application.Tests.TestSupport;
using ServiceProvider.Domain.Invoices;

namespace ServiceProvider.Application.Tests.Invoices.DeleteInvoice;

/// <summary>
/// The Invoice delete's handler with a Pending Invoice found and saved (Story 5.8); its live-update hint is in the <c>.Realtime</c>
/// part. The delete itself is covered by the Api tests of Story 5.8.
/// </summary>
public sealed partial class DeleteInvoiceCommandHandlerTests
{
    private static readonly DateTimeOffset UtcNow = new(2026, 12, 4, 5, 0, 0, TimeSpan.Zero);

    private readonly IInvoiceRepository _repository = Substitute.For<IInvoiceRepository>();
    private readonly IRealtimePublisher _realtime = Substitute.For<IRealtimePublisher>();
    private readonly DeleteInvoiceCommandHandler _handler;
    private readonly Invoice _invoice;

    public DeleteInvoiceCommandHandlerTests()
    {
        _invoice = JobWithDocuments.PendingInvoiceOf(UtcNow.AddDays(-1)).Invoice;
        _repository.FindAsync(_invoice.Id, Arg.Any<CancellationToken>()).Returns(_invoice);
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(InvoiceSaveResult.Saved);
        _handler = new DeleteInvoiceCommandHandler(_repository, _realtime);
    }
}