using System.Net;

using ServiceProvider.Api.Tests.TestSupport;
using ServiceProvider.Application.Email;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Api.Tests.Controllers;

/// <summary>
/// The two remaining rows of the 6.7-T1 matrix (Design Note 6.7-T1, section 1): Delete and Revise are the Provider's own
/// actions, which write no event and so no card, and a send that fails leaves the card the answer already wrote alone, because
/// the email is a separate outbox pass (Story 6.6).
/// </summary>
public sealed partial class NotificationsControllerTests
{
    [Fact]
    public async Task The_Providers_own_Delete_and_Revise_write_no_card()
    {
        using var factory = await FactoryAsync();
        using var client = factory.CreateClient();

        // A Draft the Provider deletes: no Customer ever answered it.
        var draft = await MakeEstimateLinkAsync(client);
        using (var deleted = await SendAsync(client, draft.AccessToken, HttpMethod.Delete, $"/api/estimates/{draft.DocumentId}?version=0"))
        {
            Assert.Equal(HttpStatusCode.NoContent, deleted.StatusCode);
        }

        Assert.False(await HasNewAsync(client, draft.AccessToken));

        // A rejection writes one card; reading the list clears it, and the Revise that follows writes no second one.
        var rejected = await MakeEstimateLinkAsync(client, draft.AccessToken);
        await PostAsync(client, $"/api/public/estimates/{rejected.Token}/reject", new { version = 0, comment = "Can you do $150?" });
        Assert.Single(await ListAsync(client, rejected.AccessToken));

        await CallAsync(
            client,
            rejected.AccessToken,
            HttpMethod.Post,
            $"/api/estimates/{rejected.DocumentId}/revise",
            new { version = 1, items = new[] { new { name = "Valve", unitPrice = 40m, type = "Material", taxable = false, quantity = 2 } } });

        Assert.False(await HasNewAsync(client, rejected.AccessToken));
        Assert.Empty(await ListAsync(client, rejected.AccessToken));
    }

    [Fact]
    public async Task A_send_that_keeps_failing_leaves_the_card_alone()
    {
        // The worker runs and every send throws; the answer and its card were saved before any of that. The database is this
        // test's own: a failing worker on the shared one would claim the answer events of the email tests of the public
        // controllers and delay them past the time those tests wait.
        var sender = new RecordingEmailSender { Failure = new EmailSendException("No mail server in this test.") };
        using var factory = new ApiFactory(
            connectionString: await SqlServerTestDatabase.GetOwnMigratedDatabaseConnectionStringAsync(),
            settings: new Dictionary<string, string?>
            {
                ["AnswerEmail:Enabled"] = "true",
                ["AnswerEmail:PollInterval"] = "00:00:00.200",
            },
            emailSender: sender);
        using var client = factory.CreateClient();
        var estimate = await MakeEstimateLinkAsync(client);

        await PostAsync(client, $"/api/public/estimates/{estimate.Token}/approve", new { version = 0 });

        // Wait until the worker has really tried to send the answer email and failed.
        var deadline = DateTime.UtcNow.AddSeconds(15);
        while (!sender.Attempts.Any(message => message.Subject.Contains("approved", StringComparison.Ordinal)) && DateTime.UtcNow < deadline)
        {
            await Task.Delay(100);
        }

        Assert.Contains(sender.Attempts, message => message.Subject.Contains("approved", StringComparison.Ordinal));
        Assert.Empty(sender.Sent);

        Assert.True(await HasNewAsync(client, estimate.AccessToken));
        var card = Assert.Single(await ListAsync(client, estimate.AccessToken));
        Assert.Equal("EstimateApproved", card.GetProperty("type").GetString());
    }
}