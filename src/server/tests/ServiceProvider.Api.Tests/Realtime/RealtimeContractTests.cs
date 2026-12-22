using System.Text.Json;

using ServiceProvider.Api.Realtime;
using ServiceProvider.Application.Realtime;
using ServiceProvider.Domain.Notifications;

namespace ServiceProvider.Api.Tests.Realtime;

/// <summary>
/// The hand-written contract shared with the client's <c>realtime-contract.ts</c> (Story 6.7, live updates T1, decision D1; T3): the JSON of
/// each message is pinned here, so a change on the server fails a test before it reaches the client. A hint carries ids and the
/// version only, never the values on the card.
/// </summary>
public sealed class RealtimeContractTests
{
    // The JSON hub protocol writes camelCase names, as the web defaults do.
    private static readonly JsonSerializerOptions Web = new(JsonSerializerDefaults.Web);

    private static readonly DateTimeOffset OccurredAt = new(2026, 12, 6, 7, 30, 0, TimeSpan.Zero);

    [Fact]
    public void The_names_are_the_ones_the_client_uses()
    {
        Assert.Equal(
            ("/hubs/provider", "/hubs/customer", "NotificationCreated", "DocumentChanged", "VersionChanged", "Watch", "estimate", "invoice"),
            (RealtimeContract.ProviderHubPath, RealtimeContract.CustomerHubPath, RealtimeContract.NotificationCreatedEvent,
                RealtimeContract.DocumentChangedEvent, RealtimeContract.VersionChangedEvent, RealtimeContract.WatchMethod,
                RealtimeContract.EstimateKind, RealtimeContract.InvoiceKind));
    }

    // The client's DocumentChangeName lists the same names in the same order; a new change is a change to the client too.
    [Fact]
    public void The_change_names_are_the_ones_the_client_parses()
    {
        Assert.Equal(
            ["Created", "Edited", "LinkGenerated", "Approved", "Rejected", "Paid", "PaidInCash", "Canceled", "MovedToActive", "Revised", "Deleted"],
            Enum.GetNames<DocumentChange>());
    }

    [Fact]
    public void DocumentChanged_carries_the_kind_the_ids_the_change_and_the_saved_version_and_not_the_Provider()
    {
        var documentId = Guid.Parse("01938a3c-0000-7000-8000-000000000002");
        var jobId = Guid.Parse("01938a3c-0000-7000-8000-000000000003");
        var providerId = Guid.Parse("01938a3c-0000-7000-8000-000000000004");

        var edited = JsonSerializer.Serialize(
            DocumentChangedMessage.From(new RealtimeDocumentChange(RealtimeDocumentKind.Estimate, documentId, jobId, providerId, DocumentChange.Edited, 3)),
            Web);
        var deleted = JsonSerializer.Serialize(
            DocumentChangedMessage.From(RealtimeDocumentChange.Deleted(RealtimeDocumentKind.Invoice, documentId, jobId, providerId)),
            Web);

        Assert.Equal(
            $$"""{"kind":"estimate","documentId":"{{documentId}}","jobId":"{{jobId}}","change":"Edited","version":3}""",
            edited);
        Assert.Equal(
            $$"""{"kind":"invoice","documentId":"{{documentId}}","jobId":"{{jobId}}","change":"Deleted","version":null}""",
            deleted);
    }

    [Fact]
    public void The_groups_are_the_Providers_and_the_documents()
    {
        var id = Guid.Parse("01938a3c-0000-7000-8000-000000000001");

        Assert.Equal("provider:01938a3c-0000-7000-8000-000000000001", RealtimeContract.ProviderGroup(id));
        Assert.Equal("doc:estimate:01938a3c-0000-7000-8000-000000000001", RealtimeContract.DocumentGroup(RealtimeDocumentKind.Estimate, id));
        Assert.Equal("doc:invoice:01938a3c-0000-7000-8000-000000000001", RealtimeContract.DocumentGroup(RealtimeDocumentKind.Invoice, id));
    }

    [Theory]
    [InlineData(NotificationType.EstimateApproved, "estimates")]
    [InlineData(NotificationType.EstimateRejected, "estimates")]
    [InlineData(NotificationType.InvoicePaid, "invoices")]
    [InlineData(NotificationType.InvoiceRejected, "invoices")]
    public void NotificationCreated_carries_the_ids_the_type_name_and_the_tab_and_nothing_from_the_card(NotificationType type, string tab)
    {
        var documentId = Guid.Parse("01938a3c-0000-7000-8000-000000000002");
        var jobId = Guid.Parse("01938a3c-0000-7000-8000-000000000003");
        var notification = Notification.For(
            Guid.NewGuid(), type, documentId, "I-0001", "Test Customer", "Fix kitchen sink", 90m, "Too high", OccurredAt);

        var json = JsonSerializer.Serialize(NotificationCreatedMessage.From(notification, jobId), Web);

        Assert.Equal(
            $$"""{"notificationId":"{{notification.Id}}","type":"{{type}}","tab":"{{tab}}","documentId":"{{documentId}}","jobId":"{{jobId}}","occurredAt":"2026-12-06T07:30:00+00:00"}""",
            json);
    }

    [Fact]
    public void VersionChanged_carries_the_version_or_null_after_a_delete()
    {
        Assert.Equal("""{"version":3}""", JsonSerializer.Serialize(new VersionChangedMessage(3), Web));
        Assert.Equal("""{"version":null}""", JsonSerializer.Serialize(new VersionChangedMessage(null), Web));
    }

    [Fact]
    public void Watch_answers_watching()
    {
        Assert.Equal("""{"watching":true}""", JsonSerializer.Serialize(new WatchResult(true), Web));
        Assert.Equal("""{"watching":false}""", JsonSerializer.Serialize(new WatchResult(false), Web));
    }
}