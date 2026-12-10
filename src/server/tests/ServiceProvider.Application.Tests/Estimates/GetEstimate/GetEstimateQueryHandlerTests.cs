using NSubstitute;

using ServiceProvider.Application.Estimates;
using ServiceProvider.Application.Estimates.GetEstimate;
using ServiceProvider.Domain.Estimates;

namespace ServiceProvider.Application.Tests.Estimates.GetEstimate;

public sealed class GetEstimateQueryHandlerTests
{
    private readonly IEstimateReader _reader = Substitute.For<IEstimateReader>();
    private readonly GetEstimateQueryHandler _handler;

    public GetEstimateQueryHandlerTests() => _handler = new GetEstimateQueryHandler(_reader);

    [Fact]
    public async Task Returns_the_Estimate_the_reader_finds()
    {
        var estimate = new EstimateDetails(
            Guid.NewGuid(),
            Guid.NewGuid(),
            "E-0001",
            EstimateStatus.Draft,
            new DateOnly(2026, 12, 1),
            "Linda Carter",
            "5552345678",
            "12 Main St",
            "Fix kitchen sink",
            90m,
            "Sales tax",
            8.875m,
            7.99m,
            97.99m,
            0,
            [],
            new EstimateCompany(null, "Acme Plumbing", ["5551112222"], null),
            null,
            null,
            null,
            null,
            null,
            false);
        _reader.GetAsync(estimate.Id, Arg.Any<CancellationToken>()).Returns(estimate);

        Assert.Same(estimate, await _handler.HandleAsync(new GetEstimateQuery(estimate.Id), CancellationToken.None));
    }

    [Fact]
    public async Task A_missing_or_another_Providers_id_is_null()
    {
        _reader.GetAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>()).Returns((EstimateDetails?)null);

        Assert.Null(await _handler.HandleAsync(new GetEstimateQuery(Guid.NewGuid()), CancellationToken.None));
    }
}