namespace ServiceProvider.Application.Email;

/// <summary>Why an email could not be sent.</summary>
public enum EmailSendFailure
{
    /// <summary>The provider answered and refused the message (invalid address, rejected sender, quota).</summary>
    Rejected,

    /// <summary>The provider could not be reached, or failed on its side. Trying again later may work.</summary>
    Unavailable,
}

/// <summary>
/// The provider refused the message or could not be reached. The message holds only a status or code, never the body, links or address,
/// and the provider's exception is not kept as <see cref="Exception.InnerException"/> because its text often repeats the address.
/// </summary>
public sealed class EmailSendException : Exception
{
    public EmailSendException()
        : this(EmailSendFailure.Unavailable, "The email could not be sent.")
    {
    }

    public EmailSendException(string message)
        : this(EmailSendFailure.Unavailable, message)
    {
    }

    public EmailSendException(EmailSendFailure failure, string message)
        : base(message)
    {
        Failure = failure;
    }

    public EmailSendFailure Failure { get; }
}