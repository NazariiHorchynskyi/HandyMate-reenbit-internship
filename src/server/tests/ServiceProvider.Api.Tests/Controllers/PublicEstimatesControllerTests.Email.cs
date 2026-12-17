using System.Net;

using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

using ServiceProvider.Api.Tests.TestSupport;
using ServiceProvider.Infrastructure.Persistence;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Api.Tests.Controllers;

/// <summary>The email to the Provider when the Customer answers (Story 4.10, Design Note 4.10-T1), through the running API.</summary>
public sealed partial class PublicEstimatesControllerTests
{
    [Fact]
    public async Task Approve_sends_the_Provider_one_email_to_the_account_email()
    {
        var sender = new RecordingEmailSender();
        using var factory = new ApiFactory(
            connectionString: await SqlServerTestDatabase.GetConnectionStringAsync(),
            settings: new Dictionary<string, string?>
            {
                ["AnswerEmail:Enabled"] = "true",
                ["AnswerEmail:PollInterval"] = "00:00:00.200",
            },
            emailSender: sender);
        using var client = factory.CreateClient();
        var linked = await LinkAsync(client);
        var accountEmail = await AccountEmailAsync(factory, linked.EstimateId);

        using var response = await AnswerAsync(client, linked.Token, Approve, version: 0);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        // The worker also sends the answers of other tests in the shared database: only this account's emails count.
        var deadline = DateTime.UtcNow.AddSeconds(15);
        while (!sender.Sent.Any(message => message.To == accountEmail && message.Subject.Contains("approved", StringComparison.Ordinal))
            && DateTime.UtcNow < deadline)
        {
            await Task.Delay(100);
        }

        var email = Assert.Single(sender.Sent, message => message.To == accountEmail && message.Subject.Contains("approved", StringComparison.Ordinal));
        Assert.Equal("Linda approved estimate E-0001", email.Subject);
        Assert.Contains("Linda approved estimate E-0001. The invoice is ready in the app.", email.PlainTextBody, StringComparison.Ordinal);
        Assert.Contains("Job: Fix kitchen sink", email.PlainTextBody, StringComparison.Ordinal);
        Assert.Contains("Total: $90.00", email.PlainTextBody, StringComparison.Ordinal);
        Assert.Matches(@"https://app\.example\.com/jobs/[0-9a-f-]{36}\r\n", email.PlainTextBody);
        Assert.Contains("<a href=\"https://app.example.com/jobs/", email.HtmlBody, StringComparison.Ordinal);
    }

    private static async Task<string> AccountEmailAsync(ApiFactory factory, Guid estimateId)
    {
        await using var scope = factory.Services.CreateAsyncScope();
        return await scope.ServiceProvider.GetRequiredService<AppDbContext>().Database
            .SqlQuery<string>($"""
                SELECT u.Email AS Value FROM Estimates e
                JOIN Providers p ON p.Id = e.ProviderId
                JOIN AspNetUsers u ON u.Id = p.UserId
                WHERE e.Id = {estimateId}
                """)
            .SingleAsync();
    }
}