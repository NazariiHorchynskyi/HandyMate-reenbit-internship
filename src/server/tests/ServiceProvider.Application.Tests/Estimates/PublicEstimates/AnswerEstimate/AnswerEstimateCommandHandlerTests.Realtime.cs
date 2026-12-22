using NSubstitute;

using ServiceProvider.Application.Estimates.PublicEstimates.AnswerEstimate;
using ServiceProvider.Application.Realtime;
using ServiceProvider.Domain.Estimates;
using ServiceProvider.Domain.Invoices;

namespace ServiceProvider.Application.Tests.Estimates.PublicEstimates.AnswerEstimate;

/// <summary>
/// The live-update hints of an answer (Story 6.7, live updates T1 and T3, section 2): after the save that returned <c>Saved</c>, one
/// <c>NotificationCreated</c> with the saved notification and the Job, one <c>DocumentChanged</c> (<c>Approved</c> or <c>Rejected</c>)
/// with the saved version of the Estimate, and for an approval that made the Job's Invoice one <c>DocumentChanged</c> <c>Created</c> for
/// it; all to the saved Estimate's Provider. Nothing for a refused answer. A save lost once sends once, for the attempt that saved, and
/// saves lost on every attempt send nothing: the retry tests of the main part.
/// </summary>
public sealed partial class AnswerEstimateCommandHandlerTests
{
    [Fact]
    public async Task A_saved_approval_sends_NotificationCreated_Approved_for_the_Estimate_and_Created_for_the_Invoice_it_made()
    {
        var added = RecordNotifications();
        Invoice? invoice = null;
        _repository.AddInvoice(Arg.Do<Invoice>(made => invoice = made));
        var (estimate, job) = Stored();

        await HandleAsync(EstimateAnswer.Approve, estimate.Version);

        var notification = Assert.Single(added);
        Assert.NotNull(invoice);
        await _realtime.Received(1).NotificationCreatedAsync(notification, job.Id, Arg.Any<CancellationToken>());
        await _realtime.Received(1).DocumentChangedAsync(
            new RealtimeDocumentChange(RealtimeDocumentKind.Estimate, estimate.Id, job.Id, estimate.ProviderId, DocumentChange.Approved, estimate.Version),
            Arg.Any<CancellationToken>());
        await _realtime.Received(1).DocumentChangedAsync(
            new RealtimeDocumentChange(RealtimeDocumentKind.Invoice, invoice.Id, job.Id, estimate.ProviderId, DocumentChange.Created, 0),
            Arg.Any<CancellationToken>());
        Assert.Equal(3, _realtime.ReceivedCalls().Count());
    }

    [Fact]
    public async Task A_saved_rejection_sends_NotificationCreated_and_Rejected_with_the_saved_version()
    {
        var added = RecordNotifications();
        var (estimate, job) = Stored();

        await HandleAsync(EstimateAnswer.Reject, estimate.Version);

        var notification = Assert.Single(added);
        await _realtime.Received(1).NotificationCreatedAsync(notification, job.Id, Arg.Any<CancellationToken>());
        await _realtime.Received(1).DocumentChangedAsync(
            new RealtimeDocumentChange(RealtimeDocumentKind.Estimate, estimate.Id, job.Id, estimate.ProviderId, DocumentChange.Rejected, estimate.Version),
            Arg.Any<CancellationToken>());
        Assert.Equal(2, _realtime.ReceivedCalls().Count());
    }

    // Approved again after Cancel and Move to Active: the Job keeps its Invoice, so no Invoice is made and none is announced.
    [Fact]
    public async Task An_approval_of_a_Job_that_already_has_an_Invoice_sends_no_Created()
    {
        var (provider, job, estimate) = StoredWithSource();
        estimate.Approve(Now.AddDays(-2), LosAngeles);
        Invoice.CreateFromEstimate(provider, job, estimate, Now.AddDays(-2));
        job.Cancel(new DateOnly(2026, 12, 4));
        job.MoveToActive();
        estimate.GenerateLink(Now.AddDays(-1));

        await HandleAsync(EstimateAnswer.Approve, estimate.Version);

        await _realtime.Received(1).DocumentChangedAsync(
            new RealtimeDocumentChange(RealtimeDocumentKind.Estimate, estimate.Id, job.Id, estimate.ProviderId, DocumentChange.Approved, estimate.Version),
            Arg.Any<CancellationToken>());
        await _realtime.DidNotReceive().DocumentChangedAsync(
            Arg.Is<RealtimeDocumentChange>(change => change.Kind == RealtimeDocumentKind.Invoice), Arg.Any<CancellationToken>());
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
}