using NSubstitute;

using ServiceProvider.Application.Estimates;
using ServiceProvider.Application.Invoices;
using ServiceProvider.Application.Invoices.CreateInvoice;
using ServiceProvider.Application.Invoices.CreateInvoiceFromEstimate;
using ServiceProvider.Application.Jobs;
using ServiceProvider.Application.Providers;
using ServiceProvider.Application.Realtime;
using ServiceProvider.Application.Tests.TestSupport;
using ServiceProvider.Domain.Invoices;
using ServiceProvider.Domain.Jobs;

namespace ServiceProvider.Application.Tests.Invoices.CreateInvoiceFromEstimate;

/// <summary>
/// The live-update hint of Add invoice again (Story 6.7, live updates T3, section 2): one <c>DocumentChanged</c> <c>Created</c> with
/// version 0 to the saved Invoice's Provider after the save, also when the read back fails; nothing for a refused create or a save
/// that did not save. The create itself is covered by the Api tests of Story 5.8.
/// </summary>
public sealed class CreateInvoiceFromEstimateCommandHandlerTests
{
    private static readonly DateTimeOffset UtcNow = new(2026, 12, 4, 5, 0, 0, TimeSpan.Zero);

    private readonly IJobRepository _jobRepository = Substitute.For<IJobRepository>();
    private readonly IInvoiceRepository _repository = Substitute.For<IInvoiceRepository>();
    private readonly IProviderRepository _providerRepository = Substitute.For<IProviderRepository>();
    private readonly IInvoiceReader _reader = Substitute.For<IInvoiceReader>();
    private readonly ICurrentProvider _currentProvider = Substitute.For<ICurrentProvider>();
    private readonly IRealtimePublisher _realtime = Substitute.For<IRealtimePublisher>();
    private readonly CreateInvoiceFromEstimateCommandHandler _handler;
    private readonly List<Invoice> _added = [];
    private readonly Guid _providerId;
    private readonly Job _job;

    public CreateInvoiceFromEstimateCommandHandlerTests()
    {
        var (provider, job, _) = JobWithDocuments.ApprovedEstimateOf(UtcNow.AddDays(-1));
        _providerId = provider.Id;
        _job = job;
        _currentProvider.ProviderId.Returns(provider.Id);
        _providerRepository.FindAsync(provider.Id, Arg.Any<CancellationToken>()).Returns(provider);
        JobWithDocuments.Found(_jobRepository, job);
        _repository.When(repository => repository.Add(Arg.Any<Invoice>())).Do(call => _added.Add(call.Arg<Invoice>()));
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(InvoiceSaveResult.Saved);
        _reader.GetAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>()).Returns(call => new InvoiceDetails(
            call.Arg<Guid>(), job.Id, "I-0001", InvoiceStatus.Pending, new DateOnly(2026, 12, 3), "Read back", null, null, "Fix kitchen sink",
            90m, null, null, null, 90m, 0, [], new DocumentCompany(null, null, [], null)));
        _handler = new CreateInvoiceFromEstimateCommandHandler(
            _jobRepository, _repository, _providerRepository, _reader, _currentProvider, new FixedTimeProvider(UtcNow), _realtime);
    }

    [Fact]
    public async Task A_saved_Invoice_sends_one_DocumentChanged_Created_with_version_0()
    {
        var result = await _handler.HandleAsync(new CreateInvoiceFromEstimateCommand(_job.Id), CancellationToken.None);

        Assert.Equal(CreateInvoiceStatus.Created, result.Status);
        var invoice = Assert.Single(_added);
        await _realtime.Received(1).DocumentChangedAsync(
            new RealtimeDocumentChange(RealtimeDocumentKind.Invoice, invoice.Id, _job.Id, _providerId, DocumentChange.Created, 0),
            Arg.Any<CancellationToken>());
        Assert.Single(_realtime.ReceivedCalls());
    }

    [Fact]
    public async Task A_saved_Invoice_sends_Created_even_when_the_read_back_fails()
    {
        _reader.GetAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>()).Returns<InvoiceDetails?>(_ => throw new OperationCanceledException());

        await Assert.ThrowsAsync<OperationCanceledException>(
            () => _handler.HandleAsync(new CreateInvoiceFromEstimateCommand(_job.Id), CancellationToken.None));

        await _realtime.Received(1).DocumentChangedAsync(
            Arg.Is<RealtimeDocumentChange>(change => change.Change == DocumentChange.Created), Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task A_refused_create_sends_nothing()
    {
        await _handler.HandleAsync(new CreateInvoiceFromEstimateCommand(Guid.NewGuid()), CancellationToken.None);
        _job.Cancel(new DateOnly(2026, 12, 3));
        var result = await _handler.HandleAsync(new CreateInvoiceFromEstimateCommand(_job.Id), CancellationToken.None);

        Assert.Equal(CreateInvoiceStatus.Invalid, result.Status);
        Assert.Empty(_realtime.ReceivedCalls());
    }

    [Theory]
    [InlineData(InvoiceSaveResult.AlreadyExists)]
    [InlineData(InvoiceSaveResult.ChangedElsewhere)]
    public async Task A_save_that_did_not_save_sends_nothing(InvoiceSaveResult save)
    {
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(save);

        await _handler.HandleAsync(new CreateInvoiceFromEstimateCommand(_job.Id), CancellationToken.None);

        Assert.Empty(_realtime.ReceivedCalls());
    }
}