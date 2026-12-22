using System.Text.Json;

using Microsoft.AspNetCore.SignalR.Client;

using ServiceProvider.Api.Realtime;
using ServiceProvider.Api.Tests.TestSupport;

using static ServiceProvider.Api.Tests.TestSupport.RealtimeTestSupport;

namespace ServiceProvider.Api.Tests.Realtime;

/// <summary>
/// <c>/hubs/customer</c> (Story 6.7, live updates T1, section 2): <c>Watch(kind, token)</c> answers <c>{ watching: true }</c> for a
/// link the version endpoint would read and <c>{ watching: false }</c>, then closes, for anything else or a second call; a watched
/// document's change, by the Provider or by the Customer's answer, sends one <c>VersionChanged</c> with the saved version, null after
/// a delete. The database tests run on the shared test database.
/// </summary>
public sealed partial class CustomerHubTests
{
    [Fact]
    public async Task Watch_of_a_working_Estimate_link_and_of_a_working_Invoice_link_is_watching()
    {
        using var factory = await ApiFactory.SharedWithDatabaseAsync();
        using var client = factory.CreateClient();
        var accessToken = (await SignUpAsync(client)).AccessToken;
        var estimate = await MakeEstimateLinkAsync(client, accessToken);
        var invoice = await MakeInvoiceLinkAsync(client, accessToken);
        await using var watchesEstimate = CustomerConnection(factory);
        await using var watchesInvoice = CustomerConnection(factory);
        await watchesEstimate.StartAsync();
        await watchesInvoice.StartAsync();

        Assert.True(await WatchAsync(watchesEstimate, RealtimeContract.EstimateKind, estimate.Token));
        Assert.True(await WatchAsync(watchesInvoice, RealtimeContract.InvoiceKind, invoice.Token));
        Assert.Equal((HubConnectionState.Connected, HubConnectionState.Connected), (watchesEstimate.State, watchesInvoice.State));
    }

    [Theory]
    [InlineData("estimate", "short")]
    [InlineData("estimate", "AbCdEfGhIjKlMnOpQrSt-_")]
    [InlineData("invoice", "AbCdEfGhIjKlMnOpQrSt-_")]
    [InlineData("bogus", "AbCdEfGhIjKlMnOpQrSt-_")]
    public async Task Watch_of_a_bad_or_unknown_token_or_kind_is_not_watching_and_closes(string kind, string token)
    {
        using var factory = await ApiFactory.SharedWithDatabaseAsync();
        await using var connection = CustomerConnection(factory);
        await connection.StartAsync();
        var closed = ClosedAsync(connection);

        Assert.False(await WatchAsync(connection, kind, token));
        await closed.WaitAsync(WaitTimeout);
    }

    [Fact]
    public async Task Watch_of_an_Estimate_token_as_an_Invoice_is_not_watching()
    {
        using var factory = await ApiFactory.SharedWithDatabaseAsync();
        using var client = factory.CreateClient();
        var estimate = await MakeEstimateLinkAsync(client, (await SignUpAsync(client)).AccessToken);
        await using var connection = CustomerConnection(factory);
        await connection.StartAsync();

        Assert.False(await WatchAsync(connection, RealtimeContract.InvoiceKind, estimate.Token));
    }

    [Fact]
    public async Task Watch_of_a_Canceled_document_or_of_one_whose_link_stopped_is_not_watching()
    {
        using var factory = await ApiFactory.SharedWithDatabaseAsync();
        using var client = factory.CreateClient();
        var accessToken = (await SignUpAsync(client)).AccessToken;
        var canceled = await MakeEstimateLinkAsync(client, accessToken);
        await CallAsync(client, accessToken, HttpMethod.Post, $"/api/jobs/{canceled.JobId}/cancel", new { version = 0 });

        // Cancel, then Move to Active: a Draft again, its link stopped until Generate link, as an expired one.
        var stopped = await MakeEstimateLinkAsync(client, accessToken);
        await CallAsync(client, accessToken, HttpMethod.Post, $"/api/jobs/{stopped.JobId}/cancel", new { version = 0 });
        await CallAsync(client, accessToken, HttpMethod.Post, $"/api/jobs/{stopped.JobId}/move-to-active", new { version = 1 });

        // The same for an Invoice: Canceled with its Job, and Pending again with its link stopped.
        var canceledInvoice = await MakeInvoiceLinkAsync(client, accessToken);
        await CallAsync(client, accessToken, HttpMethod.Post, $"/api/jobs/{canceledInvoice.JobId}/cancel", new { version = 0 });
        var stoppedInvoice = await MakeInvoiceLinkAsync(client, accessToken);
        await CallAsync(client, accessToken, HttpMethod.Post, $"/api/jobs/{stoppedInvoice.JobId}/cancel", new { version = 0 });
        await CallAsync(client, accessToken, HttpMethod.Post, $"/api/jobs/{stoppedInvoice.JobId}/move-to-active", new { version = 1 });

        (string Kind, string Token)[] refused =
        [
            (RealtimeContract.EstimateKind, canceled.Token),
            (RealtimeContract.EstimateKind, stopped.Token),
            (RealtimeContract.InvoiceKind, canceledInvoice.Token),
            (RealtimeContract.InvoiceKind, stoppedInvoice.Token),
        ];
        foreach (var (kind, token) in refused)
        {
            await using var connection = CustomerConnection(factory);
            await connection.StartAsync();
            Assert.False(await WatchAsync(connection, kind, token), $"{kind} {token}");
        }
    }

    [Fact]
    public async Task A_second_Watch_is_not_watching_and_closes_the_connection()
    {
        using var factory = await ApiFactory.SharedWithDatabaseAsync();
        using var client = factory.CreateClient();
        var estimate = await MakeEstimateLinkAsync(client, (await SignUpAsync(client)).AccessToken);
        await using var connection = CustomerConnection(factory);
        await connection.StartAsync();
        var closed = ClosedAsync(connection);

        Assert.True(await WatchAsync(connection, RealtimeContract.EstimateKind, estimate.Token));
        Assert.False(await WatchAsync(connection, RealtimeContract.EstimateKind, estimate.Token));
        await closed.WaitAsync(WaitTimeout);
    }

    [Fact]
    public async Task A_Provider_edit_then_the_Customers_approval_each_send_the_saved_version_to_the_watcher()
    {
        using var factory = await ApiFactory.SharedWithDatabaseAsync();
        using var client = factory.CreateClient();
        var estimate = await MakeEstimateLinkAsync(client, (await SignUpAsync(client)).AccessToken);
        await using var connection = CustomerConnection(factory);
        var inbox = new Inbox(connection, RealtimeContract.VersionChangedEvent);
        await connection.StartAsync();
        Assert.True(await WatchAsync(connection, RealtimeContract.EstimateKind, estimate.Token));

        var edited = await CallAsync(client, estimate.AccessToken, HttpMethod.Put, $"/api/estimates/{estimate.DocumentId}", Items(version: 0));
        var afterEdit = await inbox.NextAsync();
        await CallAsync(client, null, HttpMethod.Post, $"/api/public/estimates/{estimate.Token}/approve", new { version = 1 });
        var afterApproval = await inbox.NextAsync();
        var versionAfterApproval = await VersionAsync(client, "estimates", estimate.Token);

        // Then the next known change, Cancel job: its message is the next one, so the approval sent one message only.
        var job = await CallAsync(client, estimate.AccessToken, HttpMethod.Get, $"/api/jobs/{estimate.JobId}");
        await CallAsync(client, estimate.AccessToken, HttpMethod.Post, $"/api/jobs/{estimate.JobId}/cancel", new { version = job.GetProperty("version").GetInt32() });
        var afterCancel = await inbox.NextAsync();

        Assert.Equal("""{"version":1}""", afterEdit.GetRawText());
        Assert.Equal(edited.GetProperty("version").GetInt32(), afterEdit.GetProperty("version").GetInt32());
        Assert.Equal(2, afterApproval.GetProperty("version").GetInt32());
        Assert.Equal(2, versionAfterApproval);
        Assert.Equal(3, afterCancel.GetProperty("version").GetInt32());
    }

    [Fact]
    public async Task Paid_in_cash_sends_the_saved_version_and_a_delete_sends_null()
    {
        using var factory = await ApiFactory.SharedWithDatabaseAsync();
        using var client = factory.CreateClient();
        var accessToken = (await SignUpAsync(client)).AccessToken;
        var paid = await MakeInvoiceLinkAsync(client, accessToken);
        var deleted = await MakeEstimateLinkAsync(client, accessToken);
        await using var watchesPaid = CustomerConnection(factory);
        await using var watchesDeleted = CustomerConnection(factory);
        var paidInbox = new Inbox(watchesPaid, RealtimeContract.VersionChangedEvent);
        var deletedInbox = new Inbox(watchesDeleted, RealtimeContract.VersionChangedEvent);
        await watchesPaid.StartAsync();
        await watchesDeleted.StartAsync();
        Assert.True(await WatchAsync(watchesPaid, RealtimeContract.InvoiceKind, paid.Token));
        Assert.True(await WatchAsync(watchesDeleted, RealtimeContract.EstimateKind, deleted.Token));

        await CallAsync(client, accessToken, HttpMethod.Post, $"/api/invoices/{paid.DocumentId}/paid-in-cash", new { version = 0 });
        await CallAsync(client, accessToken, HttpMethod.Delete, $"/api/estimates/{deleted.DocumentId}?version=0");

        Assert.Equal(1, (await paidInbox.NextAsync()).GetProperty("version").GetInt32());
        Assert.Equal("""{"version":null}""", (await deletedInbox.NextAsync()).GetRawText());
    }

    [Fact]
    public async Task A_refused_change_sends_nothing_to_the_watcher()
    {
        using var factory = await ApiFactory.SharedWithDatabaseAsync();
        using var client = factory.CreateClient();
        var estimate = await MakeEstimateLinkAsync(client, (await SignUpAsync(client)).AccessToken);
        await using var connection = CustomerConnection(factory);
        var inbox = new Inbox(connection, RealtimeContract.VersionChangedEvent);
        await connection.StartAsync();
        Assert.True(await WatchAsync(connection, RealtimeContract.EstimateKind, estimate.Token));

        // A stale version is refused; then a change that saves: its message comes first, so the refused one sent none.
        using (var stale = await SendAsync(client, estimate.AccessToken, HttpMethod.Put, $"/api/estimates/{estimate.DocumentId}", Items(version: 7)))
        {
            Assert.False(stale.IsSuccessStatusCode);
        }

        await CallAsync(client, null, HttpMethod.Post, $"/api/public/estimates/{estimate.Token}/reject", new { version = 0, comment = "Too high" });

        Assert.Equal(1, (await inbox.NextAsync()).GetProperty("version").GetInt32());
    }

    // A link does not change the document (decision 7): the page hears nothing, and the next known change is its next message.
    // Cancel job and Move to Active leave the Pending Invoice with no working link, so this Generate link really saves one (a
    // Generate link while the link works saves nothing and would prove nothing).
    [Fact]
    public async Task Generate_link_of_a_watched_Invoice_sends_nothing_to_the_page()
    {
        using var factory = await ApiFactory.SharedWithDatabaseAsync();
        using var client = factory.CreateClient();
        var invoice = await MakeInvoiceLinkAsync(client, (await SignUpAsync(client)).AccessToken);
        await using var connection = CustomerConnection(factory);
        var inbox = new Inbox(connection, RealtimeContract.VersionChangedEvent);
        await connection.StartAsync();
        Assert.True(await WatchAsync(connection, RealtimeContract.InvoiceKind, invoice.Token));
        await CallAsync(client, invoice.AccessToken, HttpMethod.Post, $"/api/jobs/{invoice.JobId}/cancel", new { version = 0 });
        await CallAsync(client, invoice.AccessToken, HttpMethod.Post, $"/api/jobs/{invoice.JobId}/move-to-active", new { version = 1 });
        string[] beforeLink = [(await inbox.NextAsync()).GetRawText(), (await inbox.NextAsync()).GetRawText()];

        var linked = await CallAsync(client, invoice.AccessToken, HttpMethod.Post, $"/api/invoices/{invoice.DocumentId}/link");
        await CallAsync(client, invoice.AccessToken, HttpMethod.Post, $"/api/invoices/{invoice.DocumentId}/paid-in-cash", new { version = 2 });

        Assert.Equal(["""{"version":1}""", """{"version":2}"""], beforeLink);
        Assert.Equal(2, linked.GetProperty("version").GetInt32());
        Assert.False(string.IsNullOrEmpty(linked.GetProperty("link").GetString()));
        Assert.Equal("""{"version":3}""", (await inbox.NextAsync()).GetRawText());
    }

    private static async Task<int> VersionAsync(HttpClient client, string documents, string token) =>
        (await CallAsync(client, null, HttpMethod.Get, $"/api/public/{documents}/{token}/version")).GetProperty("version").GetInt32();
}