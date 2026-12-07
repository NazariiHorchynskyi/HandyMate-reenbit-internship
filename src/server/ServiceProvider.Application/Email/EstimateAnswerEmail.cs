using ServiceProvider.Application.Estimates.AnswerEmails;

namespace ServiceProvider.Application.Email;

/// <summary>
/// The email to the Provider when the Customer approves or rejects an Estimate (Story 4.10, Design Note 4.10-T1, decision 6):
/// plain text and simple HTML, no button and no link. All the text is in this file; the sender name is the <c>Email:SenderName</c> setting.
/// </summary>
public static class EstimateAnswerEmail
{
    /// <summary>Builds the email to <see cref="EstimateAnswerEmailData.To"/>.</summary>
    public static EmailMessage Create(EstimateAnswerEmailData data) => throw new NotImplementedException();

    /// <summary>US money with a thousands separator and two decimals, on any server culture: <c>$1,234.56</c>.</summary>
    public static string FormatMoney(decimal amount) => throw new NotImplementedException();
}