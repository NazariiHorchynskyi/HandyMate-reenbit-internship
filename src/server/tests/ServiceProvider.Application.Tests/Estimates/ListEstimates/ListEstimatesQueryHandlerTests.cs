using NSubstitute;

using ServiceProvider.Application.Estimates.ListEstimates;
using ServiceProvider.Application.Providers;
using ServiceProvider.Domain.Estimates;

namespace ServiceProvider.Application.Tests.Estimates.ListEstimates;

/// <summary>Listing the Estimates (Story 4.13, Design Note 4.13-T1): the handler returns the reader's rows for a signed-in Provider.</summary>
public sealed class ListEstimatesQueryHandlerTests
{
    private readonly IEstimateListReader _reader = Substitute.For<IEstimateListReader>();
    private readonly ICurrentProvider _currentProvider = Substitute.For<ICurrentProvider>();
    private readonly ListEstimatesQueryHandler _handler;

    public ListEstimatesQueryHandlerTests()
    {
        _currentProvider.ProviderId.Returns(Guid.NewGuid());
        _handler = new ListEstimatesQueryHandler(_reader, _currentProvider);
    }

    [Fact]
    public async Task Returns_the_readers_rows_unchanged()
    {
        IReadOnlyList<EstimateListItem> rows =
        [
            new EstimateListItem(Guid.NewGuid(), "E-0002", EstimateStatus.Draft, new DateOnly(2026, 12, 7), 178.49m, Guid.NewGuid(), "Fix kitchen sink", "Anna Rivers", "12 Main St"),
            new EstimateListItem(Guid.NewGuid(), "E-0001", EstimateStatus.Canceled, new DateOnly(2026, 12, 7), 10m, Guid.NewGuid(), "Mow the lawn", "Bob Stone", null),
        ];
        _reader.ListAsync(Arg.Any<CancellationToken>()).Returns(rows);

        var result = await _handler.HandleAsync(new ListEstimatesQuery(), CancellationToken.None);

        Assert.Same(rows, result);
    }

    [Fact]
    public async Task Nobody_signed_in_is_a_bug_and_reads_nothing()
    {
        _currentProvider.ProviderId.Returns((Guid?)null);

        await Assert.ThrowsAsync<InvalidOperationException>(() => _handler.HandleAsync(new ListEstimatesQuery(), CancellationToken.None));
        await _reader.DidNotReceiveWithAnyArgs().ListAsync(default);
    }

    [Fact]
    public void The_row_ToString_shows_the_id_only()
    {
        var id = Guid.NewGuid();
        var row = new EstimateListItem(id, "E-0001", EstimateStatus.Draft, new DateOnly(2026, 12, 7), 5m, Guid.NewGuid(), "Fix kitchen sink", "Anna Rivers", "12 Main St");

        var text = row.ToString();

        Assert.Contains(id.ToString(), text, StringComparison.Ordinal);
        Assert.DoesNotContain("Anna", text, StringComparison.Ordinal);
        Assert.DoesNotContain("Main St", text, StringComparison.Ordinal);
    }
}