using System.Globalization;
using System.Threading.RateLimiting;

using Microsoft.AspNetCore.RateLimiting;
using Microsoft.Extensions.Options;

using ServiceProvider.Api.Configuration;
using ServiceProvider.Api.Errors;

namespace ServiceProvider.Api.Extensions;

internal static class RateLimitingExtensions
{
    public static IServiceCollection AddRateLimiting(this IServiceCollection services, IConfiguration configuration)
    {
        AddIpLimitOptions<SignUpRateLimitSettings>(services, configuration, SignUpRateLimitSettings.SectionName);
        AddIpLimitOptions<SignInRateLimitSettings>(services, configuration, SignInRateLimitSettings.SectionName);
        AddIpLimitOptions<ResendConfirmationRateLimitSettings>(services, configuration, ResendConfirmationRateLimitSettings.SectionName);
        AddIpLimitOptions<ConfirmEmailRateLimitSettings>(services, configuration, ConfirmEmailRateLimitSettings.SectionName);
        AddIpLimitOptions<ForgotPasswordRateLimitSettings>(services, configuration, ForgotPasswordRateLimitSettings.SectionName);
        AddIpLimitOptions<ResetPasswordRateLimitSettings>(services, configuration, ResetPasswordRateLimitSettings.SectionName);
        AddIpLimitOptions<ChangePasswordRateLimitSettings>(services, configuration, ChangePasswordRateLimitSettings.SectionName);
        AddIpLimitOptions<LogoUploadRateLimitSettings>(services, configuration, LogoUploadRateLimitSettings.SectionName);
        AddIpLimitOptions<PublicEstimateRateLimitSettings>(services, configuration, PublicEstimateRateLimitSettings.SectionName);

        // In memory, per API instance: enough for one App Service instance. Behind a proxy the client IP needs
        // forwarded headers from the known ingress network (ForwardedHeadersSettings, UseForwardedHeaders), or all clients share one partition.
        services.AddRateLimiter(options =>
        {
            // /api/auth/refresh has no limit: its token cannot be guessed (Design Note 1.3-T2, decision 5).
            AddIpPolicy<SignUpRateLimitSettings>(options, SignUpRateLimitSettings.PolicyName);
            AddIpPolicy<SignInRateLimitSettings>(options, SignInRateLimitSettings.PolicyName);
            AddIpPolicy<ResendConfirmationRateLimitSettings>(options, ResendConfirmationRateLimitSettings.PolicyName);
            AddIpPolicy<ConfirmEmailRateLimitSettings>(options, ConfirmEmailRateLimitSettings.PolicyName);
            AddIpPolicy<ForgotPasswordRateLimitSettings>(options, ForgotPasswordRateLimitSettings.PolicyName);
            // One policy for both reset-password endpoints (check and reset): one counter per IP for the two.
            AddIpPolicy<ResetPasswordRateLimitSettings>(options, ResetPasswordRateLimitSettings.PolicyName);
            // Signed-in password change: slows down guessing the current password (Design Note 1.9-T1, decision 3).
            AddIpPolicy<ChangePasswordRateLimitSettings>(options, ChangePasswordRateLimitSettings.PolicyName);
            // Only the logo upload: it carries a file of up to 1 MB. Removing a logo and every read are not limited by it.
            AddIpPolicy<LogoUploadRateLimitSettings>(options, LogoUploadRateLimitSettings.PolicyName);
            // The Customer's Estimate link: one policy for both routes (document and version), one counter per IP for the two.
            AddIpPolicy<PublicEstimateRateLimitSettings>(options, PublicEstimateRateLimitSettings.PolicyName);

            options.OnRejected = async (context, cancellationToken) =>
            {
                var response = context.HttpContext.Response;
                if (context.Lease.TryGetMetadata(MetadataName.RetryAfter, out var retryAfter))
                {
                    response.Headers.RetryAfter = ((int)Math.Ceiling(retryAfter.TotalSeconds)).ToString(CultureInfo.InvariantCulture);
                }

                var problem = ApiProblems.TooManyRequests();
                response.StatusCode = problem.Status;
                await response.WriteAsJsonAsync(problem, options: null, ApiProblems.ContentType, cancellationToken);
            };
        });

        return services;
    }

    private static void AddIpLimitOptions<TSettings>(IServiceCollection services, IConfiguration configuration, string sectionName)
        where TSettings : class, IIpRateLimitSettings
    {
        services.AddOptions<TSettings>()
            .Bind(configuration.GetSection(sectionName))
            .Validate(settings => settings.PermitLimit > 0 && settings.Window > TimeSpan.Zero,
                $"{sectionName}: PermitLimit and Window must be greater than zero.")
            .ValidateOnStart();
    }

    // Each policy keeps its own counters, so a client that used up one limit can still call the other endpoints.
    private static void AddIpPolicy<TSettings>(RateLimiterOptions options, string policyName)
        where TSettings : class, IIpRateLimitSettings
    {
        options.AddPolicy(policyName, httpContext =>
        {
            var settings = httpContext.RequestServices.GetRequiredService<IOptions<TSettings>>().Value;
            var clientIp = httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown";

            return RateLimitPartition.GetFixedWindowLimiter(clientIp, _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = settings.PermitLimit,
                Window = settings.Window,
                QueueLimit = 0,
            });
        });
    }
}