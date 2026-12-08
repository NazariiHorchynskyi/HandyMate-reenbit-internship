using NSubstitute;

using ServiceProvider.Application.Estimates;
using ServiceProvider.Application.Invoices;
using ServiceProvider.Application.Invoices.GetInvoice;
using ServiceProvider.Domain.CatalogItems;
using ServiceProvider.Domain.Invoices;

namespace ServiceProvider.Application.Tests.Invoices.GetInvoice;

public sealed class GetInvoiceQueryHandlerTests
{
    private readonly IInvoiceReader _reader = Substitute.For<IInvoiceReader>();
    private readonly GetInvoiceQueryHandler _handler;

    public GetInvoiceQueryHandlerTests() => _handler = new GetInvoiceQueryHandler(_reader);

    [Fact]
    public async Task Returns_the_Invoice_the_reader_finds_and_null_when_it_finds_none()
    {
        var invoice = new InvoiceDetails(
            Guid.NewGuid(),
            Guid.NewGuid(),
            "I-0001",
            InvoiceStatus.Pending,
            new DateOnly(2026, 12, 7),
            "Test Customer",
            "5552345678",
            "12 Main St",
            "Fix kitchen sink",
            90m,
            "Sales tax",
            8.875m,
            7.99m,
            97.99m,
            0,
            [new InvoiceItemDetails(Guid.NewGuid(), "Valve", 45m, CatalogItemType.Material, true, 2)],
            new EstimateCompany(null, "Acme Plumbing", ["5551112222"], null));
        _reader.GetAsync(invoice.Id, Arg.Any<CancellationToken>()).Returns(invoice);

        Assert.Same(invoice, await _handler.HandleAsync(new GetInvoiceQuery(invoice.Id), CancellationToken.None));
        Assert.Null(await _handler.HandleAsync(new GetInvoiceQuery(Guid.NewGuid()), CancellationToken.None));
    }
}