using NSubstitute;

using ServiceProvider.Application.Estimates;
using ServiceProvider.Application.Estimates.GenerateEstimateLink;
using ServiceProvider.Application.Realtime;
using ServiceProvider.Domain.CatalogItems;
using ServiceProvider.Domain.Customers;
using ServiceProvider.Domain.Estimates;
using ServiceProvider.Domain.Jobs;
using ServiceProvider.Domain.Providers;

namespace ServiceProvider.Application.Tests.Estimates.GenerateEstimateLink;

/// <summary>
/// Generate link (Story 4.6, Design Note 4.6-T1, section 2): not found, not a Draft, then the Domain's GenerateLink; one save
/// only when something changed; a lost save is a working link read back (a double tap) or changed elsewhere, with no repeat.
/// </summary>
public sealed partial class GenerateEstimateLinkCommandHandlerTests
{
    private const string ReadBackLink = "https://app.example.com/e/AAAAAAAAAAAAAAAAAAAAAA";
    private static readonly DateTimeOffset UtcNow = new(2026, 12, 4, 15, 0, 0, TimeSpan.Zero);

    private readonly IEstimateRepository _repository = Substitute.For<IEstimateRepository>();
    private readonly IEstimateReader _reader = Substitute.For<IEstimateReader>();
    private readonly IRealtimePublisher _realtime = Substitute.For<IRealtimePublisher>();
    private readonly GenerateEstimateLinkCommandHandler _handler;
    private Estimate? _estimate;
    private EstimateDetails? _readBack;

    public GenerateEstimateLinkCommandHandlerTests()
    {
        _estimate = NewDraft();
        _readBack = Details(EstimateStatus.Draft, ReadBackLink);
        _repository.FindAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>()).Returns(_ => _estimate);
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(EstimateSaveResult.Saved);
        _reader.GetAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>()).Returns(_ => _readBack);
        _reader.GetAsync(Arg.Any<Guid>(), Arg.Any<DateTimeOffset>(), Arg.Any<CancellationToken>()).Returns(_ => _readBack);
        _handler = new GenerateEstimateLinkCommandHandler(_repository, _reader, new FixedTimeProvider(UtcNow), _realtime);
    }

    [Fact]
    public async Task The_first_Generate_sets_the_token_and_now_plus_7_days_saves_once_and_answers_the_Estimate_read_back()
    {
        var result = await _handler.HandleAsync(new GenerateEstimateLinkCommand(_estimate!.Id), CancellationToken.None);

        Assert.Equal(GenerateEstimateLinkStatus.Generated, result.Status);
        Assert.Same(_readBack, result.Estimate);
        Assert.NotNull(_estimate.LinkToken);
        Assert.Equal(UtcNow.AddDays(7), _estimate.LinkExpiresAt);
        Assert.Equal(0, _estimate.Version);
        await _repository.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());
        await _reader.Received(1).GetAsync(_estimate.Id, UtcNow, Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task Generate_while_the_link_works_saves_nothing_and_answers_the_same_link()
    {
        _estimate!.GenerateLink(UtcNow.AddDays(-1));
        var link = (_estimate.LinkToken, _estimate.LinkExpiresAt);

        var result = await _handler.HandleAsync(new GenerateEstimateLinkCommand(_estimate.Id), CancellationToken.None);

        Assert.Equal(GenerateEstimateLinkStatus.Generated, result.Status);
        Assert.Same(_readBack, result.Estimate);
        Assert.Equal(link, (_estimate.LinkToken, _estimate.LinkExpiresAt));
        await _repository.DidNotReceive().SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task Generate_after_7_days_keeps_the_token_starts_a_new_7_days_and_saves_once()
    {
        _estimate!.GenerateLink(UtcNow.AddDays(-8));
        var token = _estimate.LinkToken;

        var result = await _handler.HandleAsync(new GenerateEstimateLinkCommand(_estimate.Id), CancellationToken.None);

        Assert.Equal(GenerateEstimateLinkStatus.Generated, result.Status);
        Assert.Equal(token, _estimate.LinkToken);
        Assert.Equal(UtcNow.AddDays(7), _estimate.LinkExpiresAt);
        await _repository.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task A_missing_or_another_Providers_Estimate_is_not_found_and_saves_nothing()
    {
        _estimate = null;

        var result = await _handler.HandleAsync(new GenerateEstimateLinkCommand(Guid.NewGuid()), CancellationToken.None);

        Assert.Equal(GenerateEstimateLinkStatus.NotFound, result.Status);
        await _repository.DidNotReceive().SaveChangesAsync(Arg.Any<CancellationToken>());
        await _reader.DidNotReceiveWithAnyArgs().GetAsync(default, default);
        await _reader.DidNotReceiveWithAnyArgs().GetAsync(default, default, default);
    }

    [Theory]
    [InlineData(EstimateStatus.Approved)]
    [InlineData(EstimateStatus.NotApproved)]
    [InlineData(EstimateStatus.Canceled)]
    public async Task An_Estimate_that_is_not_a_Draft_gives_not_draft_on_id_and_saves_nothing(EstimateStatus status)
    {
        typeof(Estimate).GetProperty(nameof(Estimate.Status))!.SetValue(_estimate, status);

        var result = await _handler.HandleAsync(new GenerateEstimateLinkCommand(_estimate!.Id), CancellationToken.None);

        Assert.Equal(GenerateEstimateLinkStatus.Invalid, result.Status);
        Assert.Equal([new EstimateError(EstimateErrorCodes.NotDraft, "id")], result.Errors);
        Assert.Null(_estimate.LinkToken);
        await _repository.DidNotReceive().SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task A_lost_save_whose_Estimate_now_has_a_working_link_answers_that_link()
    {
        // A double tap: the other request saved its token first.
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(EstimateSaveResult.ChangedElsewhere);

        var result = await _handler.HandleAsync(new GenerateEstimateLinkCommand(_estimate!.Id), CancellationToken.None);

        Assert.Equal(GenerateEstimateLinkStatus.Generated, result.Status);
        Assert.Same(_readBack, result.Estimate);
        await _repository.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task A_lost_save_whose_Estimate_has_no_working_link_is_changed_elsewhere_with_no_repeat()
    {
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(EstimateSaveResult.ChangedElsewhere);
        _readBack = Details(EstimateStatus.Draft, link: null);

        var result = await _handler.HandleAsync(new GenerateEstimateLinkCommand(_estimate!.Id), CancellationToken.None);

        Assert.Equal(GenerateEstimateLinkStatus.ChangedElsewhere, result.Status);
        await _repository.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task A_lost_save_whose_Estimate_is_no_longer_a_Draft_is_changed_elsewhere()
    {
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(EstimateSaveResult.ChangedElsewhere);
        _readBack = Details(EstimateStatus.Canceled, ReadBackLink);

        var result = await _handler.HandleAsync(new GenerateEstimateLinkCommand(_estimate!.Id), CancellationToken.None);

        Assert.Equal(GenerateEstimateLinkStatus.ChangedElsewhere, result.Status);
    }

    [Fact]
    public async Task A_lost_save_whose_Estimate_was_deleted_is_not_found()
    {
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(EstimateSaveResult.ChangedElsewhere);
        _readBack = null;

        var result = await _handler.HandleAsync(new GenerateEstimateLinkCommand(_estimate!.Id), CancellationToken.None);

        Assert.Equal(GenerateEstimateLinkStatus.NotFound, result.Status);
    }

    [Fact]
    public async Task Generate_while_the_link_works_on_an_Estimate_deleted_before_the_read_is_not_found()
    {
        _estimate!.GenerateLink(UtcNow.AddDays(-1));
        _readBack = null;

        var result = await _handler.HandleAsync(new GenerateEstimateLinkCommand(_estimate.Id), CancellationToken.None);

        Assert.Equal(GenerateEstimateLinkStatus.NotFound, result.Status);
        await _repository.DidNotReceive().SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    // Review of PR #426: the clock is read once. Here it moves by one tick at each reading and the link expires between the first
    // and the second, so a second reading would answer Generated with no link.
    [Fact]
    public async Task Generate_while_the_link_works_answers_the_link_even_when_it_expires_before_the_clock_is_read_again()
    {
        var clock = new SteppingTimeProvider(UtcNow, TimeSpan.FromTicks(1));
        var handler = new GenerateEstimateLinkCommandHandler(_repository, _reader, clock, _realtime);
        _estimate!.GenerateLink(UtcNow.AddDays(-7).AddTicks(1));
        var expiresAt = _estimate.LinkExpiresAt!.Value;
        StubReaderWithLinkWorkingUntil(expiresAt, () => clock.GetUtcNow());

        var result = await handler.HandleAsync(new GenerateEstimateLinkCommand(_estimate.Id), CancellationToken.None);

        Assert.Equal(GenerateEstimateLinkStatus.Generated, result.Status);
        Assert.Equal(ReadBackLink, result.Estimate!.Link);
        await _repository.DidNotReceive().SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task A_saved_Generate_reads_back_at_the_moment_of_Generate()
    {
        _readBack = null;
        _reader.GetAsync(_estimate!.Id, UtcNow, Arg.Any<CancellationToken>()).Returns(Details(EstimateStatus.Draft, ReadBackLink));

        var result = await _handler.HandleAsync(new GenerateEstimateLinkCommand(_estimate.Id), CancellationToken.None);

        Assert.Equal(GenerateEstimateLinkStatus.Generated, result.Status);
        Assert.Equal(ReadBackLink, result.Estimate!.Link);
    }

    [Fact]
    public async Task A_lost_save_reads_the_Estimate_again_at_the_moment_of_Generate()
    {
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(EstimateSaveResult.ChangedElsewhere);
        _readBack = Details(EstimateStatus.Draft, link: null);
        _reader.GetAsync(_estimate!.Id, UtcNow, Arg.Any<CancellationToken>()).Returns(Details(EstimateStatus.Draft, ReadBackLink));

        var result = await _handler.HandleAsync(new GenerateEstimateLinkCommand(_estimate.Id), CancellationToken.None);

        Assert.Equal(GenerateEstimateLinkStatus.Generated, result.Status);
        Assert.Equal(ReadBackLink, result.Estimate!.Link);
    }

    // A fake of the real reader: the link is there while it works, at the moment given or else at a new clock reading.
    private void StubReaderWithLinkWorkingUntil(DateTimeOffset expiresAt, Func<DateTimeOffset> readClock)
    {
        EstimateDetails At(DateTimeOffset moment) =>
            Details(EstimateStatus.Draft, DocumentRules.IsLinkWorking(expiresAt, moment) ? ReadBackLink : null);

        _reader.GetAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>()).Returns(_ => At(readClock()));
        _reader.GetAsync(Arg.Any<Guid>(), Arg.Any<DateTimeOffset>(), Arg.Any<CancellationToken>())
            .Returns(call => At(call.ArgAt<DateTimeOffset>(1)));
    }

    private static Estimate NewDraft()
    {
        var provider = Provider.Create(Guid.NewGuid(), UtcNow, "America/Chicago");
        var customer = Customer.Create(provider.Id, UtcNow, "Linda Carter", "linda@example.com", ["(555) 234-5678"], [], null, null, null);
        var job = Job.Create(
            provider.Id,
            customer.Id,
            UtcNow.AddDays(-1),
            provider.TimeZoneId,
            "12 Main St",
            "Fix kitchen sink",
            [new VisitInput(new DateOnly(2026, 12, 5), new TimeOnly(9, 0), new TimeOnly(10, 0), "Inspect the leak")]);
        return Estimate.Create(
            provider, job, customer, UtcNow, [new EstimateLineItemInput("Labor", 80m, CatalogItemType.Service, TaxStatus.NotTaxable, 1)]);
    }

    private static EstimateDetails Details(EstimateStatus status, string? link) => new(
        Guid.NewGuid(),
        Guid.NewGuid(),
        "E-0001",
        status,
        new DateOnly(2026, 12, 4),
        "Read back",
        null,
        null,
        "Fix kitchen sink",
        80m,
        null,
        null,
        null,
        80m,
        0,
        [],
        new DocumentCompany(null, null, [], null),
        link,
        link is null ? null : UtcNow.AddDays(7),
        null,
        null,
        null,
        false);

    /// <summary>A clock that moves forward by <c>step</c> each time it is read.</summary>
    private sealed class SteppingTimeProvider(DateTimeOffset start, TimeSpan step) : TimeProvider
    {
        private DateTimeOffset _next = start;

        public override DateTimeOffset GetUtcNow()
        {
            var now = _next;
            _next += step;
            return now;
        }
    }
}