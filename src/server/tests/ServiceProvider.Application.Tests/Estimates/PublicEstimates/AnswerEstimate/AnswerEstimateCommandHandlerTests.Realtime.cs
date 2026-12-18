using NSubstitute;

using ServiceProvider.Application.Estimates;
using ServiceProvider.Application.Estimates.PublicEstimates;
using ServiceProvider.Application.Estimates.PublicEstimates.AnswerEstimate;
using ServiceProvider.Application.Realtime;
using ServiceProvider.Domain.Notifications;

namespace ServiceProvider.Application.Tests.Estimates.PublicEstimates.AnswerEstimate;

/// <summary>
/// The live-update hints of an answer (Story 6.7, live updates T1, section 2): after the save that returned <c>Saved</c>, one
/// <c>NotificationCreated</c> with the saved notification and the Job, and one <c>VersionChanged</c> with the saved version of the
/// Estimate (none for the Invoice an approval makes); nothing for a refused answer or a save lost on every attempt.
/// </summary>
public sealed partial class AnswerEstimateCommandHandlerTests
{
    [Theory]
    [MemberData(nameof(Answers))]
    public async Task A_saved_answer_sends_one_NotificationCreated_and_one_VersionChanged_with_the_saved_version(EstimateAnswer answer)
    {
        var added = RecordNotifications();
        var (estimate, job) = Stored();

        await HandleAsync(answer, estimate.Version);

        var notification = Assert.Single(added);
        await _realtime.Received(1).NotificationCreatedAsync(notification, job.Id, Arg.Any<CancellationToken>());
        await _realtime.Received(1).VersionChangedAsync(RealtimeDocumentKind.Estimate, estimate.Id, estimate.Version, Arg.Any<CancellationToken>());
        Assert.Equal(2, _realtime.ReceivedCalls().Count());
    }

    [Theory]
    [MemberData(nameof(Answers))]
    public async Task A_refused_answer_sends_nothing(EstimateAnswer answer)
    {
        var (estimate, job) = Stored();
        job.Cancel(new DateOnly(2026, 12, 1));

        await HandleAsync(answer, estimate.Version);

        Assert.Empty(_realtime.ReceivedCalls());
    }

    [Fact]
    public async Task A_stale_version_sends_nothing()
    {
        var (estimate, _) = Stored();

        await HandleAsync(EstimateAnswer.Approve, estimate.Version + 1);

        Assert.Empty(_realtime.ReceivedCalls());
    }

    [Fact]
    public async Task A_save_lost_once_then_saved_sends_once_with_the_saved_attempts_notification()
    {
        var added = RecordNotifications();
        var (first, _) = Stored();
        var (provider, again, job) = NewEstimateOf(Now.AddDays(1));
        _repository.FindByTokenAsync(Token, Arg.Any<CancellationToken>())
            .Returns(new PublicEstimateTarget(first, LosAngeles, JobTitle), new PublicEstimateTarget(again, LosAngeles, JobTitle));
        _repository.FindInvoiceSourceAsync(again, Arg.Any<CancellationToken>()).Returns(new InvoiceSource(provider, job));
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(EstimateSaveResult.ChangedElsewhere, EstimateSaveResult.Saved);

        await HandleAsync(EstimateAnswer.Approve, first.Version);

        Assert.Equal(2, added.Count);
        await _realtime.Received(1).NotificationCreatedAsync(added[1], job.Id, Arg.Any<CancellationToken>());
        await _realtime.Received(1).VersionChangedAsync(RealtimeDocumentKind.Estimate, again.Id, again.Version, Arg.Any<CancellationToken>());
        Assert.Equal(2, _realtime.ReceivedCalls().Count());
    }

    [Fact]
    public async Task Saves_lost_on_every_attempt_send_nothing()
    {
        var targets = new List<PublicEstimateTarget>();
        for (var load = 0; load <= AnswerEstimateCommandHandler.MaxSaveAttempts; load++)
        {
            var (provider, estimate, job) = NewEstimateOf(Now.AddDays(1));
            _repository.FindInvoiceSourceAsync(estimate, Arg.Any<CancellationToken>()).Returns(new InvoiceSource(provider, job));
            targets.Add(new PublicEstimateTarget(estimate, LosAngeles, JobTitle));
        }

        _repository.FindByTokenAsync(Token, Arg.Any<CancellationToken>()).Returns(targets[0], [.. targets.Skip(1)]);
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(EstimateSaveResult.ChangedElsewhere);

        await HandleAsync(EstimateAnswer.Reject, 0);

        await _realtime.DidNotReceiveWithAnyArgs().NotificationCreatedAsync(default!, default, default);
        Assert.Empty(_realtime.ReceivedCalls());
    }

    // The notification goes out with the Provider of the saved Estimate, which the public handler takes from the document.
    [Fact]
    public async Task The_notification_sent_belongs_to_the_Provider_of_the_saved_Estimate()
    {
        var (estimate, _) = Stored();

        await HandleAsync(EstimateAnswer.Approve, estimate.Version);

        await _realtime.Received(1).NotificationCreatedAsync(
            Arg.Is<Notification>(sent => sent.ProviderId == estimate.ProviderId && sent.DocumentId == estimate.Id),
            estimate.JobId,
            Arg.Any<CancellationToken>());
    }
}