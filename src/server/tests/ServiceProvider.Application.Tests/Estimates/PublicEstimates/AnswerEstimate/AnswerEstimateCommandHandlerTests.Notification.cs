using NSubstitute;

using ServiceProvider.Application.Estimates;
using ServiceProvider.Application.Estimates.PublicEstimates;
using ServiceProvider.Application.Estimates.PublicEstimates.AnswerEstimate;
using ServiceProvider.Domain.Notifications;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Application.Tests.Estimates.PublicEstimates.AnswerEstimate;

/// <summary>
/// The notification the answer writes (Story 6.7, Design Note 6.7-T1, section 2): one per answer, with the values copied, built
/// inside the retry loop so each save carries exactly one, and none at all when nothing is saved.
/// </summary>
public sealed partial class AnswerEstimateCommandHandlerTests
{
    [Fact]
    public async Task An_approval_adds_one_EstimateApproved_notification_with_the_copied_values()
    {
        var added = RecordNotifications();
        var (estimate, _) = Stored();

        await HandleAsync(EstimateAnswer.Approve, estimate.Version);

        var notification = Assert.Single(added);
        Assert.Equal(NotificationType.EstimateApproved, notification.Type);
        Assert.Equal(estimate.ProviderId, notification.ProviderId);
        Assert.Equal(estimate.Id, notification.DocumentId);
        Assert.Equal(estimate.Number, notification.DocumentNumber);
        Assert.Equal("Renamed Customer", notification.CustomerName);
        Assert.Equal(JobTitle, notification.JobTitle);
        Assert.Equal(estimate.Total, notification.Total);
        Assert.Equal(Now, notification.OccurredAt);
        Assert.Null(notification.Comment);
        Assert.Null(notification.ReadAt);
    }

    // BUG-054: the approval keeps the current details in the same save, and the Invoice it makes keeps none.
    [Fact]
    public async Task An_approval_keeps_the_current_details_on_the_Estimate_and_none_on_the_new_Invoice()
    {
        var (estimate, job) = Stored();

        await HandleAsync(EstimateAnswer.Approve, estimate.Version);

        Assert.Equal(
            (JobTitle, "9 New Rd", "Renamed Customer", "5550001111"),
            (estimate.JobTitle, estimate.Address, estimate.CustomerName, estimate.CustomerPhone));
        var invoice = Assert.IsType<ServiceProvider.Domain.Invoices.Invoice>(job.Invoice);
        Assert.Null(invoice.JobTitle);
        Assert.Null(invoice.CustomerName);
        Assert.Null(invoice.CustomerPhone);
        Assert.Null(invoice.Address);
    }

    [Fact]
    public async Task A_rejection_adds_one_EstimateRejected_notification_with_the_comment()
    {
        var added = RecordNotifications();
        var (estimate, _) = Stored();

        await HandleAsync(EstimateAnswer.Reject, estimate.Version);

        var notification = Assert.Single(added);
        Assert.Equal(NotificationType.EstimateRejected, notification.Type);
        Assert.Equal(("Renamed Customer", JobTitle), (notification.CustomerName, notification.JobTitle));
        Assert.Null(estimate.CustomerName);
        Assert.Equal("Can you do $150?", notification.Comment);
    }

    [Fact]
    public async Task A_refused_answer_adds_no_notification()
    {
        var added = RecordNotifications();
        var (estimate, job) = Stored();
        job.Cancel(new DateOnly(2026, 12, 1), TestDocumentDetails.Any);

        await HandleAsync(EstimateAnswer.Approve, estimate.Version);

        Assert.Empty(added);
    }

    [Fact]
    public async Task Every_attempt_of_a_lost_save_carries_exactly_one_notification()
    {
        var added = RecordNotifications();

        // A fresh Draft for every load, as the repository reads it after a lost save: one for each attempt and one for the re-read.
        var targets = new List<PublicEstimateTarget>();
        for (var load = 0; load <= AnswerEstimateCommandHandler.MaxSaveAttempts; load++)
        {
            var (provider, estimate, job) = NewEstimateOf(Now.AddDays(1));
            _repository.FindInvoiceSourceAsync(estimate, Arg.Any<CancellationToken>()).Returns(new InvoiceSource(provider, job));
            targets.Add(new PublicEstimateTarget(estimate, LosAngeles, CurrentDetails));
        }

        _repository.FindByTokenAsync(Token, Arg.Any<CancellationToken>()).Returns(targets[0], [.. targets.Skip(1)]);
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(EstimateSaveResult.ChangedElsewhere);

        await HandleAsync(EstimateAnswer.Approve, 0);

        // One per attempt, never two in one save: a save that is lost forgets the row it added, so only a save that succeeds writes one.
        Assert.Equal(AnswerEstimateCommandHandler.MaxSaveAttempts, added.Count);
        await _repository.Received(AnswerEstimateCommandHandler.MaxSaveAttempts).SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    private List<Notification> RecordNotifications()
    {
        var added = new List<Notification>();
        _repository.When(repository => repository.AddNotification(Arg.Any<Notification>()))
            .Do(call => added.Add(call.Arg<Notification>()));
        return added;
    }
}