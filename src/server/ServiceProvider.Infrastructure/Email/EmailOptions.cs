namespace ServiceProvider.Infrastructure.Email;

/// <summary>Which service sends the email.</summary>
public enum EmailProvider
{
    /// <summary>Azure Communication Services Email: Staging and Production.</summary>
    AzureCommunicationServices,

    /// <summary>Plain SMTP without authentication or TLS, for Mailpit. Accepted only in Development.</summary>
    Smtp,
}

/// <summary>Email settings, bound from the <c>Email</c> section. Validated on start by <see cref="EmailOptionsValidator"/>.</summary>
public sealed class EmailOptions
{
    public const string SectionName = "Email";

    public EmailProvider Provider { get; set; }

    /// <summary>The address the email is sent from. For ACS it must belong to a verified sending domain.</summary>
    public string FromAddress { get; set; } = string.Empty;

    /// <summary>The sender name shown next to the address (the product name). Used by the SMTP sender; ACS takes it from the sender username of the domain.</summary>
    public string SenderName { get; set; } = string.Empty;

    /// <summary>ACS connection string. A secret: set it through environment variables or user secrets, never in git.</summary>
    public string? AcsConnectionString { get; set; }

    public string? SmtpHost { get; set; }

    public int SmtpPort { get; set; }
}