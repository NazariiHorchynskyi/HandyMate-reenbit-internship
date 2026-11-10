using System.Net.Http.Json;
using System.Text.Json;

using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;

using ServiceProvider.Application.Email;
using ServiceProvider.Infrastructure.Email;

namespace ServiceProvider.Infrastructure.Tests.Email;

public sealed class SmtpEmailSenderMailpitTests
{
    [RequiresMailpitFact]
    public async Task Send_delivers_an_html_and_text_message_with_the_sender_name_to_Mailpit()
    {
        var smtp = RequiresMailpitFactAttribute.Smtp!.Split(':');
        var options = Microsoft.Extensions.Options.Options.Create(new EmailOptions
        {
            Provider = EmailProvider.Smtp,
            FromAddress = "noreply@serviceprovider.local",
            SenderName = "Service Provider",
            SmtpHost = smtp[0],
            SmtpPort = int.Parse(smtp[1], System.Globalization.CultureInfo.InvariantCulture),
        });
        var subject = $"Mailpit test {Guid.NewGuid():N}";
        var sender = new SmtpEmailSender(options, NullLogger<SmtpEmailSender>.Instance);

        await sender.SendAsync(new EmailMessage("anna@example.com", subject, "<p>Hello <b>Anna</b></p>", "Hello Anna"), CancellationToken.None);

        using var mailpit = new HttpClient { BaseAddress = new Uri(RequiresMailpitFactAttribute.Url!) };
        string? id = null;
        try
        {
            using var list = JsonDocument.Parse(await mailpit.GetStringAsync(new Uri($"api/v1/search?query=subject:%22{subject}%22", UriKind.Relative)));
            var found = Assert.Single(list.RootElement.GetProperty("messages").EnumerateArray());
            id = found.GetProperty("ID").GetString();

            using var message = JsonDocument.Parse(await mailpit.GetStringAsync(new Uri($"api/v1/message/{id}", UriKind.Relative)));
            var root = message.RootElement;
            Assert.Equal("Service Provider", root.GetProperty("From").GetProperty("Name").GetString());
            Assert.Equal("noreply@serviceprovider.local", root.GetProperty("From").GetProperty("Address").GetString());
            Assert.Equal("anna@example.com", root.GetProperty("To")[0].GetProperty("Address").GetString());
            Assert.Contains("Anna", root.GetProperty("HTML").GetString(), StringComparison.Ordinal);
            Assert.Contains("Hello Anna", root.GetProperty("Text").GetString(), StringComparison.Ordinal);
        }
        finally
        {
            // Remove only this test's message, not the developer's inbox.
            if (id is not null)
            {
                using var request = new HttpRequestMessage(HttpMethod.Delete, new Uri("api/v1/messages", UriKind.Relative))
                {
                    Content = JsonContent.Create(new { IDs = new[] { id } }),
                };
                (await mailpit.SendAsync(request)).Dispose();
            }
        }
    }
}