using System.Globalization;

using ServiceProvider.Application.AnswerEmails;
using ServiceProvider.Application.Email;
using ServiceProvider.Domain.Invoices;

namespace ServiceProvider.Application.Tests.Email;

/// <summary>
/// The email to the Provider when the Customer rejects or pays an Invoice (Stories 5.9 and 5.10, Design Note 5.10/5.11-T1, decision
/// 9): the card's words, both parts, no link. The Paid subject has the total; the text has the Job title, the date and the total.
/// </summary>
public sealed class InvoiceAnswerEmailTests
{
    [Fact]
    public void A_rejection_has_the_rejected_subject_and_text_with_the_job_the_date_the_total_and_the_comment()
    {
        var message = InvoiceAnswerEmail.Create(Data(InvoiceEventType.InvoiceRejected, "Can you do $150?"));

        Assert.Equal(("owner@example.com", "Linda Brown rejected invoice I-0001"), (message.To, message.Subject));
        Assert.Equal(
            "Linda Brown rejected invoice I-0001 for Fix kitchen sink on 11/21/2026.\r\n\r\nTotal: $187.43.\r\n\r\nComment: “Can you do $150?”",
            message.PlainTextBody);
        Assert.Equal(
            "<p>Linda Brown rejected invoice I-0001 for Fix kitchen sink on 11/21/2026.</p><p>Total: $187.43.</p><p>Comment: “Can you do $150?”</p>",
            message.HtmlBody);
    }

    [Fact]
    public void A_payment_has_the_paid_subject_with_the_total_and_text_with_the_job_the_date_and_the_total_and_no_comment()
    {
        var message = InvoiceAnswerEmail.Create(Data(InvoiceEventType.InvoicePaid, total: 1234.56m));

        Assert.Equal(("owner@example.com", "Linda Brown paid invoice I-0001, $1,234.56"), (message.To, message.Subject));
        Assert.Equal(
            "Linda Brown paid invoice I-0001 for Fix kitchen sink on 11/21/2026.\r\n\r\nTotal: $1,234.56.",
            message.PlainTextBody);
        Assert.Equal(
            "<p>Linda Brown paid invoice I-0001 for Fix kitchen sink on 11/21/2026.</p><p>Total: $1,234.56.</p>",
            message.HtmlBody);
    }

    [Fact]
    public void A_payment_never_shows_a_comment_even_when_the_event_has_one()
    {
        var message = InvoiceAnswerEmail.Create(Data(InvoiceEventType.InvoicePaid, "Stray comment"));

        Assert.DoesNotContain("Stray comment", message.PlainTextBody, StringComparison.Ordinal);
        Assert.DoesNotContain("Stray comment", message.HtmlBody, StringComparison.Ordinal);
    }

    [Fact]
    public void A_comment_with_a_link_tag_and_line_breaks_is_escaped_in_HTML_and_keeps_its_breaks_in_both_parts()
    {
        var message = InvoiceAnswerEmail.Create(Data(
            InvoiceEventType.InvoiceRejected,
            "<a href=\"https://x.test\">x</a>\nThanks\r\nBye\rNow",
            customerName: "Tom & <Jerry>",
            jobTitle: "Fix <sink>"));

        Assert.Contains("<p>Comment: “&lt;a href=&quot;https://x.test&quot;&gt;x&lt;/a&gt;<br>Thanks<br>Bye<br>Now”</p>", message.HtmlBody, StringComparison.Ordinal);
        Assert.Contains("<p>Tom &amp; &lt;Jerry&gt; rejected invoice I-0001 for Fix &lt;sink&gt; on 11/21/2026.</p>", message.HtmlBody, StringComparison.Ordinal);
        Assert.Contains("Comment: “<a href=\"https://x.test\">x</a>\r\nThanks\r\nBye\r\nNow”", message.PlainTextBody, StringComparison.Ordinal);
        Assert.Equal("Tom & <Jerry> rejected invoice I-0001", message.Subject);
    }

    [Theory]
    [InlineData(InvoiceEventType.InvoiceRejected)]
    [InlineData(InvoiceEventType.InvoicePaid)]
    public void Neither_part_has_a_button_or_a_link(InvoiceEventType type)
    {
        var message = InvoiceAnswerEmail.Create(Data(type, type == InvoiceEventType.InvoiceRejected ? "Too much" : null));

        foreach (var part in new[] { message.HtmlBody, message.PlainTextBody })
        {
            foreach (var forbidden in new[] { "<a", "href", "http", "://", "<button", "<form" })
            {
                Assert.DoesNotContain(forbidden, part, StringComparison.OrdinalIgnoreCase);
            }
        }
    }

    [Theory]
    [InlineData(InvoiceEventType.InvoiceRejected)]
    [InlineData(InvoiceEventType.InvoicePaid)]
    public void A_line_break_in_the_Customer_name_becomes_a_space_in_the_subject(InvoiceEventType type)
    {
        var message = InvoiceAnswerEmail.Create(Data(type, "No", customerName: "Linda\r\nBrown"));

        Assert.StartsWith("Linda Brown ", message.Subject, StringComparison.Ordinal);
        Assert.DoesNotContain('\n', message.Subject);
    }

    [Fact]
    public void An_event_type_with_no_email_is_refused_and_never_sent_as_a_payment()
    {
        var data = Data((InvoiceEventType)999);

        var exception = Assert.Throws<ArgumentOutOfRangeException>(() => InvoiceAnswerEmail.Create(data));

        Assert.Equal("data", exception.ParamName);
    }

    [Fact]
    public void The_money_and_the_date_do_not_follow_the_server_culture()
    {
        var before = CultureInfo.CurrentCulture;
        CultureInfo.CurrentCulture = CultureInfo.GetCultureInfo("de-DE");
        try
        {
            var message = InvoiceAnswerEmail.Create(Data(InvoiceEventType.InvoicePaid, total: 1234.56m));

            Assert.Equal("Linda Brown paid invoice I-0001, $1,234.56", message.Subject);
            Assert.Equal(
                "Linda Brown paid invoice I-0001 for Fix kitchen sink on 11/21/2026.\r\n\r\nTotal: $1,234.56.",
                message.PlainTextBody);
        }
        finally
        {
            CultureInfo.CurrentCulture = before;
        }
    }

    [Fact]
    public void The_data_prints_only_its_ids()
    {
        var data = Data(InvoiceEventType.InvoiceRejected, "Too much");

        Assert.Equal($"InvoiceAnswerEmailData {{ EventId = {data.EventId}, InvoiceId = {data.InvoiceId} }}", data.ToString());
    }

    [Fact]
    public void The_email_to_send_prints_only_its_ids()
    {
        var data = Data(InvoiceEventType.InvoiceRejected, "Too much");
        var toSend = new AnswerEmailToSend { EventId = data.EventId, DocumentId = data.InvoiceId, Message = new EmailMessage(data.To, "Subject", "<p>Body</p>", "Body") };

        Assert.Equal($"AnswerEmailToSend {{ EventId = {data.EventId}, DocumentId = {data.InvoiceId} }}", toSend.ToString());
    }

    internal static InvoiceAnswerEmailData Data(
        InvoiceEventType type,
        string? comment = null,
        string customerName = "Linda Brown",
        string jobTitle = "Fix kitchen sink",
        decimal total = 187.43m,
        string to = "owner@example.com") => new()
        {
            EventId = Guid.NewGuid(),
            InvoiceId = Guid.NewGuid(),
            Type = type,
            On = new DateOnly(2026, 11, 21),
            Comment = comment,
            Number = "I-0001",
            CustomerName = customerName,
            JobTitle = jobTitle,
            Total = total,
            To = to,
        };
}