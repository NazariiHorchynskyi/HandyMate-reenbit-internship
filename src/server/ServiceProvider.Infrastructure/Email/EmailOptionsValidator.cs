using System.Net.Mail;

using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Options;

namespace ServiceProvider.Infrastructure.Email;

/// <summary>Fails the start of the application when the email settings are incomplete, so a wrong sender never sends mail.</summary>
internal sealed class EmailOptionsValidator(IHostEnvironment environment) : IValidateOptions<EmailOptions>
{
    private const string Prefix = EmailOptions.SectionName;

    public ValidateOptionsResult Validate(string? name, EmailOptions options)
    {
        ArgumentNullException.ThrowIfNull(options);

        var errors = new List<string>();

        if (!Enum.IsDefined(options.Provider))
        {
            errors.Add($"{Prefix}__Provider must be {nameof(EmailProvider.AzureCommunicationServices)} or {nameof(EmailProvider.Smtp)}.");
        }

        if (!MailAddress.TryCreate(options.FromAddress, out var from) || from.Address != options.FromAddress)
        {
            errors.Add($"{Prefix}__FromAddress must be a plain email address such as noreply@example.com.");
        }

        if (string.IsNullOrWhiteSpace(options.SenderName))
        {
            errors.Add($"{Prefix}__SenderName is not set. Use the product name.");
        }

        switch (options.Provider)
        {
            case EmailProvider.AzureCommunicationServices when string.IsNullOrWhiteSpace(options.AcsConnectionString)
                && string.IsNullOrWhiteSpace(options.AcsEndpoint):
                errors.Add($"{Prefix}__AcsEndpoint is not set (in Azure the API signs in with its managed identity). "
                    + $"For local use set {Prefix}__AcsConnectionString through environment variables or user secrets instead.");
                break;

            case EmailProvider.AzureCommunicationServices when string.IsNullOrWhiteSpace(options.AcsConnectionString)
                && !IsHttpsUri(options.AcsEndpoint):
                errors.Add($"{Prefix}__AcsEndpoint must be an https address such as https://name.region.communication.azure.com.");
                break;

            case EmailProvider.Smtp when !environment.IsDevelopment():
                // Local settings must not be able to send production mail to a test inbox.
                errors.Add($"{Prefix}__Provider {nameof(EmailProvider.Smtp)} is allowed only in Development, not in {environment.EnvironmentName}.");
                break;

            case EmailProvider.Smtp:
                if (string.IsNullOrWhiteSpace(options.SmtpHost))
                {
                    errors.Add($"{Prefix}__SmtpHost is not set.");
                }

                if (options.SmtpPort is < 1 or > 65535)
                {
                    errors.Add($"{Prefix}__SmtpPort must be between 1 and 65535.");
                }

                break;

            default:
                break;
        }

        return errors.Count == 0 ? ValidateOptionsResult.Success : ValidateOptionsResult.Fail(errors);
    }

    private static bool IsHttpsUri(string? value) =>
        Uri.TryCreate(value, UriKind.Absolute, out var uri) && uri.Scheme == Uri.UriSchemeHttps;
}