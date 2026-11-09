using Microsoft.AspNetCore.Mvc;

using ServiceProvider.Application.Email;

namespace ServiceProvider.Api.Controllers;

/// <summary>
/// Sends one test email without a use case. Development only, and only with the SMTP provider (Mailpit):
/// <see cref="Configuration.DevEmailControllerFeatureProvider"/> removes this controller otherwise, so the route does not exist.
/// Kept out of the OpenAPI document, so the generated client does not change.
/// <para>
/// TEMPORARY: this controller will be removed once email verification is implemented, because that use case will send
/// real emails through <see cref="IEmailSender"/> and make this endpoint unnecessary. That is also why it builds the
/// <see cref="EmailMessage"/> inline and keeps a hard-coded <c>Recipient</c>: there is no use case, template or user
/// to take them from yet, and the code is not meant to be reused.
/// </para>
/// </summary>
[ApiController]
[Route("dev/test-email")]
[ApiExplorerSettings(IgnoreApi = true)]
public sealed class DevEmailController(IEmailSender emailSender) : ControllerBase
{
    // Temporary, like the whole controller (removed with email verification). Fixed: Mailpit keeps every message
    // whatever the address, so no request body is needed.
    private const string Recipient = "developer@example.com";

    /// <summary>Accepted (202), not delivered. A provider failure becomes the usual 500 problem response; the details are logged.</summary>
    [HttpPost]
    public async Task<IActionResult> SendAsync(CancellationToken cancellationToken)
    {
        // Built here only because this controller is temporary; real emails get their content from a use case.
        var message = new EmailMessage(
            to: Recipient,
            subject: "Test email",
            htmlBody: "<p>This is a <strong>test email</strong> from the development endpoint.</p>",
            plainTextBody: "This is a test email from the development endpoint.");

        await emailSender.SendAsync(message, cancellationToken);
        return Accepted();
    }
}