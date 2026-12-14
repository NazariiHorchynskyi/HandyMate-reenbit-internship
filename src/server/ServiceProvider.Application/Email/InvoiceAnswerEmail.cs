namespace ServiceProvider.Application.Email;

/// <summary>
/// The email to the Provider when the Customer rejects or pays an Invoice (Stories 5.9 and 5.10, Design Note 5.10/5.11-T1, decision
/// 9): plain text and simple HTML, no button and no link. All the text is in this file.
/// </summary>
public static class InvoiceAnswerEmail
{
    /// <summary>Builds the email to <see cref="InvoiceAnswerEmailData.To"/>.</summary>
    public static EmailMessage Create(InvoiceAnswerEmailData data) =>
        throw new NotImplementedException("Story 5.10: InvoiceAnswerEmail.Create.");
}