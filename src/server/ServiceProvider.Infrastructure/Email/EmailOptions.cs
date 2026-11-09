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

    /// <summary>
    /// ACS endpoint (<c>https://name.region.communication.azure.com</c>). In Azure the API signs in with its managed identity
    /// (<c>AZURE_CLIENT_ID</c>), so there is no secret. Used when <see cref="AcsConnectionString"/> is empty.
    /// </summary>
    public string? AcsEndpoint { get; set; }

    /// <summary>ACS connection string, for local use. A secret: set it through environment variables or user secrets, never in git.</summary>
    public string? AcsConnectionString { get; set; }

    public string? SmtpHost { get; set; }

    public int SmtpPort { get; set; }
}