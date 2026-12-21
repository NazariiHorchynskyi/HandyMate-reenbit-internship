using System.Net;
using System.Net.Http.Json;

using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

using ServiceProvider.Api.Tests.TestSupport;
using ServiceProvider.Infrastructure.Persistence;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Api.Tests.Controllers;

/// <summary>
/// The email to the Provider when the Customer rejects or pays an Invoice (Stories 5.9 and 5.10, Design Note 5.10/5.11-T1), through
/// the running API with the worker on: Reject sends one Rejected email, Pay one Paid email, and a payment in cash none.
/// </summary>
public sealed partial class PublicInvoicesControllerTests
{
    [Fact]
    public async Task Reject_sends_the_Provider_one_Rejected_email_to_the_account_email_and_Pay_one_Paid_email()
    {
        var sender = new RecordingEmailSender();
        using var factory = await EmailFactoryAsync(sender);
        using var client = factory.CreateClient();
        var (_, rejectToken, rejectedId) = await MakeLinkAsync(client);
        var (_, payToken, paidId) = await MakeLinkAsync(client);
        var rejectedOwner = await AccountEmailAsync(factory, rejectedId);
        var paidOwner = await AccountEmailAsync(factory, paidId);

        using (var rejected = await client.PostAsJsonAsync(RejectUrl(rejectToken), new { version = 0, comment = "Can you do $150?" }))
        {
            Assert.Equal(HttpStatusCode.OK, rejected.StatusCode);
        }

        using (var paid = await client.PostAsJsonAsync(PayUrl(payToken), new { version = 0 }))
        {
            Assert.Equal(HttpStatusCode.OK, paid.StatusCode);
        }

        await WaitForAsync(sender, rejectedOwner);
        await WaitForAsync(sender, paidOwner);

        // The worker also sends the answers of other tests in the shared database, and the sign-up's "Confirm your email" goes
        // through the same sender: only the invoice answers to these accounts count.
        var rejection = Assert.Single(sender.Sent, message => IsInvoiceAnswerTo(message, rejectedOwner));
        Assert.Equal("Test Customer rejected invoice I-0001", rejection.Subject);
        Assert.Contains("Comment: \"Can you do $150?\"", rejection.PlainTextBody, StringComparison.Ordinal);
        Assert.Matches(@"Revise the invoice in the job:\r\nhttps://app\.example\.com/jobs/[0-9a-f-]{36}\r\n", rejection.PlainTextBody);
        var payment = Assert.Single(sender.Sent, message => IsInvoiceAnswerTo(message, paidOwner));
        Assert.Equal("Test Customer paid invoice I-0001", payment.Subject);
        Assert.Contains("Test Customer paid invoice I-0001. The job is now Completed.", payment.PlainTextBody, StringComparison.Ordinal);
        Assert.Contains("Total: $90.00", payment.PlainTextBody, StringComparison.Ordinal);
        Assert.Matches(@"See the job and its profit:\r\nhttps://app\.example\.com/jobs/[0-9a-f-]{36}\r\n", payment.PlainTextBody);
        Assert.Contains("<a href=\"https://app.example.com/jobs/", payment.HtmlBody, StringComparison.Ordinal);
    }

    [Fact]
    public async Task A_payment_in_cash_sends_no_email()
    {
        var sender = new RecordingEmailSender();
        using var factory = await EmailFactoryAsync(sender);
        using var client = factory.CreateClient();
        var (accessToken, _, cashId) = await MakeLinkAsync(client);
        var (_, token, sentinelId) = await MakeLinkAsync(client);
        var cashOwner = await AccountEmailAsync(factory, cashId);
        var sentinelOwner = await AccountEmailAsync(factory, sentinelId);

        using (var cash = await CashAsync(client, accessToken, cashId, 0))
        {
            Assert.Equal(HttpStatusCode.OK, cash.StatusCode);
        }

        // A sentinel: once the other Provider's rejection is mailed, a pass has run after the cash payment as well.
        using (var rejected = await client.PostAsJsonAsync(RejectUrl(token), new { version = 0, comment = Comment }))
        {
            Assert.Equal(HttpStatusCode.OK, rejected.StatusCode);
        }

        await WaitForAsync(sender, sentinelOwner);
        await Task.Delay(TimeSpan.FromSeconds(1));

        Assert.DoesNotContain(sender.Sent, message => IsInvoiceAnswerTo(message, cashOwner));
    }

    private static async Task<ApiFactory> EmailFactoryAsync(RecordingEmailSender sender) => new(
        connectionString: await SqlServerTestDatabase.GetConnectionStringAsync(),
        settings: new Dictionary<string, string?>
        {
            ["AnswerEmail:Enabled"] = "true",
            ["AnswerEmail:PollInterval"] = "00:00:00.200",
        },
        emailSender: sender);

    private static async Task WaitForAsync(RecordingEmailSender sender, string to)
    {
        var deadline = DateTime.UtcNow.AddSeconds(15);
        while (!sender.Sent.Any(message => IsInvoiceAnswerTo(message, to)) && DateTime.UtcNow < deadline)
        {
            await Task.Delay(100);
        }

        Assert.Contains(sender.Sent, message => IsInvoiceAnswerTo(message, to));
    }

    // The sign-up's confirmation email goes to the same address through the same sender; an answer's subject has "invoice I-".
    private static bool IsInvoiceAnswerTo(ServiceProvider.Application.Email.EmailMessage message, string to) =>
        message.To == to && message.Subject.Contains(" invoice I-", StringComparison.Ordinal);

    private static async Task<string> AccountEmailAsync(ApiFactory factory, Guid invoiceId)
    {
        await using var scope = factory.Services.CreateAsyncScope();
        return await scope.ServiceProvider.GetRequiredService<AppDbContext>().Database
            .SqlQuery<string>($"""
                SELECT u.Email AS Value FROM Invoices i
                JOIN Providers p ON p.Id = i.ProviderId
                JOIN AspNetUsers u ON u.Id = p.UserId
                WHERE i.Id = {invoiceId}
                """)
            .SingleAsync();
    }
}