namespace ServiceProvider.Application.Email;

/// <summary>
/// The email to the Provider when the Customer approves or rejects an Estimate, or rejects or pays an Invoice (Story 6.6, Design
/// Note 6.6-T1). A stub: the tests of the task fail until the build fills it in.
/// </summary>
public static class CustomerActionEmail
{
    /// <summary>Builds the email to <see cref="CustomerActionEmailData.To"/>.</summary>
    public static EmailMessage Create(CustomerActionEmailData data) => throw new NotImplementedException();
}