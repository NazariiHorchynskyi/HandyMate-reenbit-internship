using System.Text;

using Microsoft.Extensions.Options;

namespace ServiceProvider.Infrastructure.Auth;

/// <summary>Runs on startup (ValidateOnStart): the API does not start with a missing or weak signing key.</summary>
public sealed class JwtSettingsValidator : IValidateOptions<JwtSettings>
{
    public ValidateOptionsResult Validate(string? name, JwtSettings options)
    {
        ArgumentNullException.ThrowIfNull(options);

        var failures = new List<string>();

        if (string.IsNullOrWhiteSpace(options.Issuer))
        {
            failures.Add("Jwt:Issuer is required.");
        }

        if (string.IsNullOrWhiteSpace(options.Audience))
        {
            failures.Add("Jwt:Audience is required.");
        }

        // The message never contains the key itself.
        if (string.IsNullOrWhiteSpace(options.SigningKey))
        {
            failures.Add("Jwt:SigningKey is not configured. Set Jwt__SigningKey (see .env.example).");
        }
        else if (Encoding.UTF8.GetByteCount(options.SigningKey) < JwtSettings.MinSigningKeyBytes)
        {
            failures.Add($"Jwt:SigningKey must be at least {JwtSettings.MinSigningKeyBytes} bytes.");
        }

        return failures.Count == 0 ? ValidateOptionsResult.Success : ValidateOptionsResult.Fail(failures);
    }
}