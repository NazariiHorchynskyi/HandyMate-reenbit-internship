using NSubstitute;

using ServiceProvider.Application.Estimates;
using ServiceProvider.Application.Jobs;
using ServiceProvider.Application.Jobs.GetJob;
using ServiceProvider.Domain.Estimates;
using ServiceProvider.Domain.Jobs;

namespace ServiceProvider.Application.Tests.Jobs.GetJob;

public sealed class GetJobQueryHandlerTests
{
    private readonly IJobRepository _repository = Substitute.For<IJobRepository>();
    private readonly GetJobQueryHandler _handler;

    public GetJobQueryHandlerTests() => _handler = new GetJobQueryHandler(_repository);

    [Fact]
    public async Task Returns_the_Job_the_repository_finds()
    {
        var job = new JobDetails(
            Guid.NewGuid(),
            JobStatus.Active,
            new DateOnly(2026, 11, 24),
            null,
            null,
            new JobCustomer(Guid.NewGuid(), "Mary-Jane O'Brien", "mj@example.com", "5552345678"),
            "12 Main St, Apt #4",
            "Fix kitchen sink",
            [new VisitDetails(Guid.NewGuid(), new DateOnly(2026, 11, 25), new TimeOnly(9, 0), new TimeOnly(11, 30), "Inspect the leak", 0)],
            0,
            CanBeDeleted: true,
            HasDraftDocuments: false,
            HasExpenses: false,
            Estimate: new EstimateSummary(Guid.NewGuid(), "E-0001", EstimateStatus.Draft, new DateOnly(2026, 12, 1), 150.50m, 3));
        _repository.GetAsync(job.Id, Arg.Any<CancellationToken>()).Returns(job);

        Assert.Same(job, await _handler.HandleAsync(new GetJobQuery(job.Id), CancellationToken.None));
    }

    [Fact]
    public async Task A_missing_or_another_Providers_id_is_null()
    {
        _repository.GetAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>()).Returns((JobDetails?)null);

        Assert.Null(await _handler.HandleAsync(new GetJobQuery(Guid.NewGuid()), CancellationToken.None));
    }
}