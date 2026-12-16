using NSubstitute;

using ServiceProvider.Application.Invoices.ListInvoices;
using ServiceProvider.Application.Providers;
using ServiceProvider.Domain.Invoices;

namespace ServiceProvider.Application.Tests.Invoices.ListInvoices;

/// <summary>Listing the Invoices (Story 5.5, Design Note 5.5-T1): the handler returns the reader's rows for a signed-in Provider.</summary>
public sealed class ListInvoicesQueryHandlerTests
{
    private readonly IInvoiceListReader _reader = Substitute.For<IInvoiceListReader>();
    private readonly ICurrentProvider _currentProvider = Substitute.For<ICurrentProvider>();
    private readonly ListInvoicesQueryHandler _handler;

    public ListInvoicesQueryHandlerTests()
    {
        _currentProvider.ProviderId.Returns(Guid.NewGuid());
        _handler = new ListInvoicesQueryHandler(_reader, _currentProvider);
    }

    [Fact]
    public async Task Returns_the_readers_rows_unchanged()
    {
        IReadOnlyList<InvoiceListItem> rows =
        [
            new InvoiceListItem(Guid.NewGuid(), "I-0002", InvoiceStatus.Pending, new DateOnly(2026, 12, 7), 178.49m, Guid.NewGuid(), "Fix kitchen sink", "Anna Rivers", "12 Main St"),
            new InvoiceListItem(Guid.NewGuid(), "I-0001", InvoiceStatus.Paid, new DateOnly(2026, 12, 7), 10m, Guid.NewGuid(), "Mow the lawn", "Bob Stone", null),
        ];
        _reader.ListAsync(Arg.Any<CancellationToken>()).Returns(rows);

        var result = await _handler.HandleAsync(new ListInvoicesQuery(), CancellationToken.None);

        Assert.Same(rows, result);
    }

    [Fact]
    public async Task A_Provider_with_no_Invoices_gets_an_empty_list()
    {
        _reader.ListAsync(Arg.Any<CancellationToken>()).Returns([]);

        var result = await _handler.HandleAsync(new ListInvoicesQuery(), CancellationToken.None);

        Assert.Empty(result);
    }

    [Fact]
    public async Task A_missing_query_is_refused_and_reads_nothing()
    {
        await Assert.ThrowsAsync<ArgumentNullException>(() => _handler.HandleAsync(null!, CancellationToken.None));
        await _reader.DidNotReceiveWithAnyArgs().ListAsync(default);
    }

    [Fact]
    public async Task Nobody_signed_in_is_a_bug_and_reads_nothing()
    {
        _currentProvider.ProviderId.Returns((Guid?)null);

        await Assert.ThrowsAsync<InvalidOperationException>(() => _handler.HandleAsync(new ListInvoicesQuery(), CancellationToken.None));
        await _reader.DidNotReceiveWithAnyArgs().ListAsync(default);
    }

    [Fact]
    public void The_row_ToString_shows_the_id_only()
    {
        var id = Guid.NewGuid();
        var row = new InvoiceListItem(id, "I-0001", InvoiceStatus.Pending, new DateOnly(2026, 12, 7), 5m, Guid.NewGuid(), "Fix kitchen sink", "Anna Rivers", "12 Main St");

        Assert.Equal($"InvoiceListItem {{ Id = {id} }}", row.ToString());
    }
}