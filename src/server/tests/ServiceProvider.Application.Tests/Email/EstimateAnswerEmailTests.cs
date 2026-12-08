using System.Globalization;

using ServiceProvider.Application.Email;
using ServiceProvider.Application.Estimates.AnswerEmails;
using ServiceProvider.Domain.Estimates;

namespace ServiceProvider.Application.Tests.Email;

/// <summary>The email to the Provider when the Customer answers (Story 4.10, Design Note 4.10-T1, decision 6): the card's words, both parts, no link.</summary>
public sealed class EstimateAnswerEmailTests
{
    [Fact]
    public void An_approval_has_the_approved_subject_and_text_with_the_total_with_tax_and_the_US_date()
    {
        var message = EstimateAnswerEmail.Create(Data(EstimateEventType.EstimateApproved));

        Assert.Equal(("owner@example.com", "Linda Brown approved estimate E-0001"), (message.To, message.Subject));
        Assert.Equal(
            "Linda Brown approved estimate E-0001 for Fix kitchen sink on 11/21/2026.\r\n\r\nTotal: $187.43.",
            message.PlainTextBody);
        Assert.Equal(
            "<p>Linda Brown approved estimate E-0001 for Fix kitchen sink on 11/21/2026.</p><p>Total: $187.43.</p>",
            message.HtmlBody);
    }

    [Fact]
    public void A_rejection_has_the_rejected_subject_and_text_with_the_comment()
    {
        var message = EstimateAnswerEmail.Create(Data(EstimateEventType.EstimateNotApproved, "Can you do $150?"));

        Assert.Equal("Linda Brown rejected estimate E-0001", message.Subject);
        Assert.Equal(
            "Linda Brown rejected estimate E-0001 for Fix kitchen sink on 11/21/2026.\r\n\r\nTotal: $187.43.\r\n\r\nComment: “Can you do $150?”",
            message.PlainTextBody);
        Assert.Equal(
            "<p>Linda Brown rejected estimate E-0001 for Fix kitchen sink on 11/21/2026.</p><p>Total: $187.43.</p><p>Comment: “Can you do $150?”</p>",
            message.HtmlBody);
    }

    [Fact]
    public void A_comment_with_a_link_tag_and_line_breaks_is_escaped_in_HTML_and_keeps_its_breaks_in_both_parts()
    {
        var message = EstimateAnswerEmail.Create(Data(
            EstimateEventType.EstimateNotApproved,
            "<a href=\"https://x.test\">x</a>\nThanks\r\nBye\rNow",
            customerName: "Tom & <Jerry>",
            jobTitle: "Fix <sink>"));

        Assert.Contains("<p>Comment: “&lt;a href=&quot;https://x.test&quot;&gt;x&lt;/a&gt;<br>Thanks<br>Bye<br>Now”</p>", message.HtmlBody, StringComparison.Ordinal);
        Assert.Contains("<p>Tom &amp; &lt;Jerry&gt; rejected estimate E-0001 for Fix &lt;sink&gt; on 11/21/2026.</p>", message.HtmlBody, StringComparison.Ordinal);
        Assert.Contains("Comment: “<a href=\"https://x.test\">x</a>\r\nThanks\r\nBye\r\nNow”", message.PlainTextBody, StringComparison.Ordinal);
        Assert.Equal("Tom & <Jerry> rejected estimate E-0001", message.Subject);
    }

    [Theory]
    [InlineData(EstimateEventType.EstimateApproved)]
    [InlineData(EstimateEventType.EstimateNotApproved)]
    public void Neither_part_has_a_button_or_a_link(EstimateEventType type)
    {
        var message = EstimateAnswerEmail.Create(Data(type, type == EstimateEventType.EstimateNotApproved ? "Too much" : null));

        foreach (var part in new[] { message.HtmlBody, message.PlainTextBody })
        {
            foreach (var forbidden in new[] { "<a", "href", "http", "://", "<button", "<form" })
            {
                Assert.DoesNotContain(forbidden, part, StringComparison.OrdinalIgnoreCase);
            }
        }
    }

    [Fact]
    public void A_line_break_in_the_Customer_name_becomes_a_space_in_the_subject()
    {
        var message = EstimateAnswerEmail.Create(Data(EstimateEventType.EstimateNotApproved, "No", customerName: "Linda\r\nBrown"));

        Assert.Equal("Linda Brown rejected estimate E-0001", message.Subject);
    }

    [Theory]
    [InlineData("0", "$0.00")]
    [InlineData("187.43", "$187.43")]
    [InlineData("1234.56", "$1,234.56")]
    [InlineData("1234567.8", "$1,234,567.80")]
    public void Money_is_US_dollars_with_a_thousands_separator_and_two_decimals(string amount, string expected)
    {
        Assert.Equal(expected, EstimateAnswerEmail.FormatMoney(decimal.Parse(amount, CultureInfo.InvariantCulture)));
    }

    [Fact]
    public void The_money_and_the_date_do_not_follow_the_server_culture()
    {
        var before = CultureInfo.CurrentCulture;
        CultureInfo.CurrentCulture = CultureInfo.GetCultureInfo("de-DE");
        try
        {
            var message = EstimateAnswerEmail.Create(Data(EstimateEventType.EstimateApproved, total: 1234.56m));

            Assert.Equal(
                "Linda Brown approved estimate E-0001 for Fix kitchen sink on 11/21/2026.\r\n\r\nTotal: $1,234.56.",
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
        var data = Data(EstimateEventType.EstimateNotApproved, "Too much");

        Assert.Equal($"EstimateAnswerEmailData {{ EventId = {data.EventId}, EstimateId = {data.EstimateId} }}", data.ToString());
    }

    internal static EstimateAnswerEmailData Data(
        EstimateEventType type,
        string? comment = null,
        string customerName = "Linda Brown",
        string jobTitle = "Fix kitchen sink",
        decimal total = 187.43m,
        string to = "owner@example.com") => new()
        {
            EventId = Guid.NewGuid(),
            EstimateId = Guid.NewGuid(),
            Type = type,
            On = new DateOnly(2026, 11, 21),
            Comment = comment,
            Number = "E-0001",
            CustomerName = customerName,
            JobTitle = jobTitle,
            Total = total,
            To = to,
        };
}