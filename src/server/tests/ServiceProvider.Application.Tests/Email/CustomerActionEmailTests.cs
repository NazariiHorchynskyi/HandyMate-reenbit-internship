using System.Globalization;

using ServiceProvider.Application.AnswerEmails;
using ServiceProvider.Application.Email;

namespace ServiceProvider.Application.Tests.Email;

/// <summary>
/// The email to the Provider when the Customer approves or rejects an Estimate, or rejects or pays an Invoice (Story 6.6, Design
/// Note 6.6-T1): the words of the mockup, the box of details, the one link to the Job, the escaping and both parts.
/// </summary>
public sealed class CustomerActionEmailTests
{
    private static readonly Guid JobId = Guid.Parse("0192f3a4-7c1e-7b52-9d6a-3f5e8a1b2c4d");
    private static readonly string Link = $"https://app.example.com/jobs/{JobId}";

    public static TheoryData<CustomerActionKind, string, string, string, string> Events => new()
    {
        { CustomerActionKind.EstimateApproved, "Linda Brown approved estimate E-0001", "Linda Brown approved estimate E-0001. The invoice is ready in the app.", "See the estimate and the invoice in the job:", "Approved" },
        { CustomerActionKind.EstimateRejected, "Linda Brown rejected estimate E-0001", "Linda Brown rejected estimate E-0001 and asked for a change.", "Revise the estimate in the job:", "Rejected" },
        { CustomerActionKind.InvoiceRejected, "Linda Brown rejected invoice I-0001", "Linda Brown rejected invoice I-0001 and asked for a change.", "Revise the invoice in the job:", "Rejected" },
        { CustomerActionKind.InvoicePaid, "Linda Brown paid invoice I-0001", "Linda Brown paid invoice I-0001. The job is now Completed.", "See the job and its profit:", "Paid" },
    };

    public static TheoryData<CustomerActionKind> Kinds => new()
    {
        CustomerActionKind.EstimateApproved,
        CustomerActionKind.EstimateRejected,
        CustomerActionKind.InvoiceRejected,
        CustomerActionKind.InvoicePaid,
    };

    public static TheoryData<CustomerActionKind, string> KindsWithAnswerLabel => new()
    {
        { CustomerActionKind.EstimateApproved, "Approved" },
        { CustomerActionKind.EstimateRejected, "Rejected" },
        { CustomerActionKind.InvoiceRejected, "Rejected" },
        { CustomerActionKind.InvoicePaid, "Paid" },
    };

    public static TheoryData<CustomerActionKind, string> KindsWithNextStep => new()
    {
        { CustomerActionKind.EstimateApproved, "See the estimate and the invoice in the job:" },
        { CustomerActionKind.EstimateRejected, "Revise the estimate in the job:" },
        { CustomerActionKind.InvoiceRejected, "Revise the invoice in the job:" },
        { CustomerActionKind.InvoicePaid, "See the job and its profit:" },
    };

    [Theory]
    [MemberData(nameof(Events))]
    public void Each_event_has_its_subject_sentence_and_next_step_in_both_parts(
        CustomerActionKind kind, string subject, string sentence, string nextStep, string answerLabel)
    {
        var message = CustomerActionEmail.Create(Data(kind));

        Assert.Equal(("owner@example.com", subject), (message.To, message.Subject));
        foreach (var part in new[] { message.HtmlBody, message.PlainTextBody })
        {
            Assert.Contains("Hello,", part, StringComparison.Ordinal);
            Assert.Contains(sentence, part, StringComparison.Ordinal);
            Assert.Contains(nextStep, part, StringComparison.Ordinal);
            Assert.Contains("Thanks,", part, StringComparison.Ordinal);
            Assert.Contains("The HandyMate team", part, StringComparison.Ordinal);
        }

        Assert.Contains($"{answerLabel}: 11/21/2026", message.PlainTextBody, StringComparison.Ordinal);
    }

    [Fact]
    public void The_Paid_subject_is_one_line_with_no_amount()
    {
        var message = CustomerActionEmail.Create(Data(CustomerActionKind.InvoicePaid, total: 1234.56m));

        Assert.Equal("Linda Brown paid invoice I-0001", message.Subject);
        Assert.DoesNotContain("$", message.Subject, StringComparison.Ordinal);
    }

    [Fact]
    public void The_plain_text_of_a_payment_is_the_greeting_the_sentence_the_box_the_next_step_with_the_address_and_the_sign_off()
    {
        var message = CustomerActionEmail.Create(Data(CustomerActionKind.InvoicePaid, total: 1234.56m));

        Assert.Equal(
            string.Join(
                "\r\n",
                "Hello,",
                "",
                "Linda Brown paid invoice I-0001. The job is now Completed.",
                "",
                "Job: Fix kitchen sink",
                "Customer: Linda Brown",
                "Total: $1,234.56",
                "Paid: 11/21/2026",
                "",
                "See the job and its profit:",
                Link,
                "",
                "Thanks,",
                "The HandyMate team"),
            message.PlainTextBody);
    }

    [Fact]
    public void The_plain_text_of_a_rejection_has_the_comment_in_the_box_after_the_date()
    {
        var message = CustomerActionEmail.Create(Data(CustomerActionKind.EstimateRejected, "Can you do $150?"));

        Assert.Contains(
            "Total: $187.43\r\nRejected: 11/21/2026\r\nComment: \"Can you do $150?\"\r\n\r\nRevise the estimate in the job:\r\n" + Link,
            message.PlainTextBody,
            StringComparison.Ordinal);
    }

    [Theory]
    [InlineData(CustomerActionKind.EstimateRejected)]
    [InlineData(CustomerActionKind.InvoiceRejected)]
    public void The_comment_is_in_straight_quotes_in_both_parts(CustomerActionKind kind)
    {
        var message = CustomerActionEmail.Create(Data(kind, "Can you do $150?"));

        Assert.Contains(">\"Can you do $150?\"</td>", message.HtmlBody, StringComparison.Ordinal);
        Assert.Contains("Comment: \"Can you do $150?\"", message.PlainTextBody, StringComparison.Ordinal);
        foreach (var part in new[] { message.HtmlBody, message.PlainTextBody })
        {
            Assert.DoesNotContain('\u201C', part);
            Assert.DoesNotContain('\u201D', part);
        }
    }

    [Fact]
    public void A_comment_with_its_own_quotes_keeps_them_inside_the_straight_quotes()
    {
        var message = CustomerActionEmail.Create(Data(CustomerActionKind.EstimateRejected, "Use the \"small\" one"));

        Assert.Contains(">\"Use the &quot;small&quot; one\"</td>", message.HtmlBody, StringComparison.Ordinal);
        Assert.Contains("Comment: \"Use the \"small\" one\"", message.PlainTextBody, StringComparison.Ordinal);
    }

    [Theory]
    [MemberData(nameof(KindsWithAnswerLabel))]
    public void The_html_box_has_the_job_the_customer_the_total_and_the_answer_with_its_date(CustomerActionKind kind, string answerLabel)
    {
        var html = CustomerActionEmail.Create(Data(kind, total: 1234.56m)).HtmlBody;

        Assert.Contains("<table", html, StringComparison.Ordinal);
        foreach (var cell in new[] { "Job", "Fix kitchen sink", "Customer", "Linda Brown", "Total", "$1,234.56", answerLabel, "11/21/2026" })
        {
            Assert.Contains($">{cell}<", html, StringComparison.Ordinal);
        }
    }

    [Theory]
    [InlineData(CustomerActionKind.EstimateApproved, false)]
    [InlineData(CustomerActionKind.EstimateRejected, true)]
    [InlineData(CustomerActionKind.InvoiceRejected, true)]
    [InlineData(CustomerActionKind.InvoicePaid, false)]
    public void Only_a_rejection_has_a_comment_row_even_when_the_event_has_a_comment(CustomerActionKind kind, bool hasComment)
    {
        var message = CustomerActionEmail.Create(Data(kind, "Stray comment"));

        Assert.Equal(hasComment, message.HtmlBody.Contains("Stray comment", StringComparison.Ordinal));
        Assert.Equal(hasComment, message.PlainTextBody.Contains("Stray comment", StringComparison.Ordinal));
        Assert.Equal(hasComment, message.HtmlBody.Contains(">Comment<", StringComparison.Ordinal));
    }

    [Fact]
    public void A_rejection_without_a_comment_has_no_comment_row()
    {
        var message = CustomerActionEmail.Create(Data(CustomerActionKind.InvoiceRejected));

        Assert.DoesNotContain("Comment", message.HtmlBody, StringComparison.Ordinal);
        Assert.DoesNotContain("Comment", message.PlainTextBody, StringComparison.Ordinal);
    }

    [Theory]
    [MemberData(nameof(Kinds))]
    public void The_html_has_exactly_one_link_to_the_Job_and_no_button_or_form(CustomerActionKind kind)
    {
        var html = CustomerActionEmail.Create(Data(kind)).HtmlBody;

        Assert.Equal(1, CountOf("<a ", html));
        Assert.Contains($"<a href=\"{Link}\"", html, StringComparison.Ordinal);
        Assert.Contains(">Open the job in HandyMate</a>", html, StringComparison.Ordinal);
        Assert.DoesNotContain("<button", html, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain("<form", html, StringComparison.OrdinalIgnoreCase);
    }

    [Theory]
    [MemberData(nameof(KindsWithNextStep))]
    public void The_link_has_no_token_or_query_and_the_plain_text_shows_the_same_address_as_text(CustomerActionKind kind, string nextStep)
    {
        var message = CustomerActionEmail.Create(Data(kind));

        Assert.Equal(1, CountOf(Link, message.PlainTextBody));
        Assert.Contains($"{nextStep}\r\n{Link}", message.PlainTextBody, StringComparison.Ordinal);
        Assert.DoesNotContain("<a", message.PlainTextBody, StringComparison.Ordinal);
        Assert.DoesNotContain("?", message.HtmlBody.Split("href=\"")[1].Split('"')[0], StringComparison.Ordinal);
        Assert.DoesNotContain(Link + "?", message.PlainTextBody, StringComparison.Ordinal);
    }

    [Fact]
    public void A_comment_with_markup_and_line_breaks_is_escaped_in_HTML_and_keeps_its_breaks_in_both_parts()
    {
        var message = CustomerActionEmail.Create(Data(CustomerActionKind.InvoiceRejected, "<b>x</b>\nline 2\r\nline 3\rline 4"));

        Assert.Contains("&lt;b&gt;x&lt;/b&gt;<br>line 2<br>line 3<br>line 4", message.HtmlBody, StringComparison.Ordinal);
        Assert.DoesNotContain("<b>x</b>", message.HtmlBody, StringComparison.Ordinal);
        Assert.Contains("Comment: \"<b>x</b>\r\nline 2\r\nline 3\r\nline 4\"", message.PlainTextBody, StringComparison.Ordinal);
        Assert.Equal(1, CountOf("<a ", message.HtmlBody));
    }

    [Theory]
    [InlineData(CustomerActionKind.EstimateRejected)]
    [InlineData(CustomerActionKind.InvoiceRejected)]
    public void The_web_addresses_in_a_comment_are_not_clickable_in_either_part_and_the_one_link_stays(CustomerActionKind kind)
    {
        var message = CustomerActionEmail.Create(Data(kind, "Pay here:\n\nhttps://evil.test/login or HTTP://evil.test or www.evil.test"));

        foreach (var part in new[] { message.HtmlBody, message.PlainTextBody })
        {
            Assert.DoesNotContain("://evil", part, StringComparison.OrdinalIgnoreCase);
            Assert.DoesNotContain("www.evil", part, StringComparison.OrdinalIgnoreCase);
            Assert.Contains("evil.test", part, StringComparison.Ordinal);
        }

        Assert.Equal(1, CountOf("<a ", message.HtmlBody));
        Assert.Equal(1, CountOf(Link, message.PlainTextBody));
        Assert.Contains($"<a href=\"{Link}\"", message.HtmlBody, StringComparison.Ordinal);
    }

    [Fact]
    public void A_comment_without_web_addresses_is_unchanged()
    {
        var message = CustomerActionEmail.Create(Data(CustomerActionKind.InvoiceRejected, "Too much, sorry"));

        Assert.Contains("Comment: \"Too much, sorry\"", message.PlainTextBody, StringComparison.Ordinal);
    }

    [Fact]
    public void Hostile_names_make_a_one_line_subject_and_an_escaped_body()
    {
        var message = CustomerActionEmail.Create(Data(
            CustomerActionKind.EstimateApproved,
            customerName: "Tom\r\n<a href=\"https://evil.test\">Jerry</a> & Co",
            jobTitle: "Fix <sink>"));

        Assert.Equal("Tom <a href=\"https://evil.test\">Jerry</a> & Co approved estimate E-0001", message.Subject);
        Assert.DoesNotContain('\n', message.Subject);
        Assert.DoesNotContain('\r', message.Subject);
        Assert.Contains("&lt;a href=&quot;https://evil.test&quot;&gt;Jerry&lt;/a&gt; &amp; Co approved estimate E-0001.", message.HtmlBody, StringComparison.Ordinal);
        Assert.Contains("Fix &lt;sink&gt;", message.HtmlBody, StringComparison.Ordinal);
        Assert.DoesNotContain("evil.test\">", message.HtmlBody, StringComparison.Ordinal);
        Assert.Equal(1, CountOf("<a ", message.HtmlBody));
    }

    [Fact]
    public void A_line_break_in_a_name_cannot_add_a_line_to_the_plain_text()
    {
        var message = CustomerActionEmail.Create(Data(
            CustomerActionKind.InvoicePaid,
            customerName: "Tom\r\nTotal: $0.00",
            jobTitle: "Fix\nsink\rnow"));

        var lines = message.PlainTextBody.Split("\r\n");
        Assert.Contains("Job: Fix sink now", lines);
        Assert.Contains("Customer: Tom Total: $0.00", lines);
        Assert.Single(lines, line => line.StartsWith("Total:", StringComparison.Ordinal));
    }

    [Theory]
    [MemberData(nameof(Kinds))]
    public void The_email_ends_with_the_sign_off_and_has_no_footer(CustomerActionKind kind)
    {
        var message = CustomerActionEmail.Create(Data(kind));

        Assert.EndsWith("The HandyMate team", message.PlainTextBody, StringComparison.Ordinal);
        Assert.EndsWith("The HandyMate team</p></div>", message.HtmlBody, StringComparison.Ordinal);
        Assert.DoesNotContain("You get this email", message.HtmlBody + message.PlainTextBody, StringComparison.Ordinal);
    }

    [Fact]
    public void A_kind_with_no_email_is_refused_and_never_sent_as_another()
    {
        var data = Data((CustomerActionKind)999);

        var exception = Assert.Throws<ArgumentOutOfRangeException>(() => CustomerActionEmail.Create(data));

        Assert.Equal("data", exception.ParamName);
    }

    [Fact]
    public void The_money_and_the_date_do_not_follow_the_server_culture()
    {
        var before = CultureInfo.CurrentCulture;
        CultureInfo.CurrentCulture = CultureInfo.GetCultureInfo("de-DE");
        try
        {
            var message = CustomerActionEmail.Create(Data(CustomerActionKind.InvoicePaid, total: 1234.56m));

            Assert.Contains("Total: $1,234.56\r\nPaid: 11/21/2026", message.PlainTextBody, StringComparison.Ordinal);
        }
        finally
        {
            CultureInfo.CurrentCulture = before;
        }
    }

    [Theory]
    [InlineData("0", "$0.00")]
    [InlineData("187.43", "$187.43")]
    [InlineData("1234.56", "$1,234.56")]
    [InlineData("1234567.8", "$1,234,567.80")]
    public void Money_is_US_dollars_with_a_thousands_separator_and_two_decimals(string amount, string expected)
    {
        Assert.Equal(expected, AnswerEmailText.FormatMoney(decimal.Parse(amount, CultureInfo.InvariantCulture)));
    }

    [Fact]
    public void The_data_prints_only_its_ids()
    {
        var data = Data(CustomerActionKind.EstimateRejected, "Too much");

        Assert.Equal($"CustomerActionEmailData {{ EventId = {data.EventId}, DocumentId = {data.DocumentId} }}", data.ToString());
    }

    [Fact]
    public void The_email_to_send_prints_only_its_ids()
    {
        var data = Data(CustomerActionKind.InvoiceRejected, "Too much");
        var toSend = new AnswerEmailToSend { EventId = data.EventId, DocumentId = data.DocumentId, Message = new EmailMessage(data.To, "Subject", "<p>Body</p>", "Body") };

        Assert.Equal($"AnswerEmailToSend {{ EventId = {data.EventId}, DocumentId = {data.DocumentId} }}", toSend.ToString());
    }

    internal static CustomerActionEmailData Data(
        CustomerActionKind kind,
        string? comment = null,
        string customerName = "Linda Brown",
        string jobTitle = "Fix kitchen sink",
        decimal total = 187.43m,
        string to = "owner@example.com") => new()
        {
            EventId = Guid.NewGuid(),
            DocumentId = Guid.NewGuid(),
            Kind = kind,
            On = new DateOnly(2026, 11, 21),
            Comment = comment,
            Number = kind is CustomerActionKind.InvoiceRejected or CustomerActionKind.InvoicePaid ? "I-0001" : "E-0001",
            CustomerName = customerName,
            JobTitle = jobTitle,
            Total = total,
            JobLink = new Uri(Link),
            To = to,
        };

    private static int CountOf(string value, string text) => text.Split(value).Length - 1;
}