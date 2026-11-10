using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Hosting;

using ServiceProvider.Infrastructure.Email;

namespace ServiceProvider.Infrastructure.Tests.Email;

public sealed class EmailOptionsValidatorTests
{
    private static EmailOptions Smtp() => new()
    {
        Provider = EmailProvider.Smtp,
        FromAddress = "noreply@serviceprovider.local",
        SenderName = "Service Provider",
        SmtpHost = "127.0.0.1",
        SmtpPort = 1025,
    };

    private static EmailOptions Acs() => new()
    {
        Provider = EmailProvider.AzureCommunicationServices,
        FromAddress = "noreply@example.com",
        SenderName = "Service Provider",
        AcsConnectionString = "endpoint=https://test.communication.azure.com/;accesskey=dGVzdA==",
    };

    private static ValidateResult Validate(EmailOptions options, string environment = "Development")
    {
        var result = new EmailOptionsValidator(new FakeEnvironment(environment)).Validate(name: null, options);
        return new ValidateResult(result.Succeeded, result.Failures?.ToArray() ?? []);
    }

    [Fact]
    public void Complete_smtp_settings_are_valid_in_development()
    {
        Assert.True(Validate(Smtp()).Succeeded);
    }

    [Fact]
    public void Complete_acs_settings_are_valid_in_every_environment()
    {
        Assert.True(Validate(Acs(), "Development").Succeeded);
        Assert.True(Validate(Acs(), "Staging").Succeeded);
        Assert.True(Validate(Acs(), "Production").Succeeded);
    }

    [Theory]
    [InlineData("Staging")]
    [InlineData("Production")]
    public void Smtp_is_rejected_outside_development(string environment)
    {
        var result = Validate(Smtp(), environment);

        Assert.False(result.Succeeded);
        Assert.Contains(result.Failures, failure => failure.Contains("only in Development", StringComparison.Ordinal));
    }

    [Fact]
    public void Acs_without_an_endpoint_or_a_connection_string_is_rejected_and_names_the_keys()
    {
        var options = Acs();
        options.AcsConnectionString = " ";

        var result = Validate(options, "Production");

        Assert.False(result.Succeeded);
        Assert.Contains(result.Failures, failure => failure.Contains("Email__AcsEndpoint", StringComparison.Ordinal)
            && failure.Contains("Email__AcsConnectionString", StringComparison.Ordinal));
    }

    [Fact]
    public void Acs_endpoint_alone_is_valid_because_the_managed_identity_signs_in()
    {
        var options = Acs();
        options.AcsConnectionString = null;
        options.AcsEndpoint = "https://acs-service-provider.europe.communication.azure.com";

        Assert.True(Validate(options, "Staging").Succeeded);
    }

    [Theory]
    [InlineData("acs-service-provider.europe.communication.azure.com")]
    [InlineData("http://acs-service-provider.europe.communication.azure.com")]
    public void Acs_endpoint_must_be_an_https_address(string endpoint)
    {
        var options = Acs();
        options.AcsConnectionString = null;
        options.AcsEndpoint = endpoint;

        var result = Validate(options, "Staging");

        Assert.False(result.Succeeded);
        Assert.Contains(result.Failures, failure => failure.Contains("Email__AcsEndpoint must be an https", StringComparison.Ordinal));
    }

    [Theory]
    [InlineData("")]
    [InlineData("not-an-address")]
    [InlineData("Service <noreply@example.com>")]
    public void From_address_must_be_a_plain_address(string from)
    {
        var options = Acs();
        options.FromAddress = from;

        var result = Validate(options);

        Assert.False(result.Succeeded);
        Assert.Contains(result.Failures, failure => failure.Contains("Email__FromAddress", StringComparison.Ordinal));
    }

    [Fact]
    public void Sender_name_is_required()
    {
        var options = Acs();
        options.SenderName = "";

        var result = Validate(options);

        Assert.False(result.Succeeded);
        Assert.Contains(result.Failures, failure => failure.Contains("Email__SenderName", StringComparison.Ordinal));
    }

    [Theory]
    [InlineData(null, 1025, "Email__SmtpHost")]
    [InlineData("", 1025, "Email__SmtpHost")]
    [InlineData("127.0.0.1", 0, "Email__SmtpPort")]
    [InlineData("127.0.0.1", 70000, "Email__SmtpPort")]
    public void Smtp_needs_a_host_and_a_valid_port(string? host, int port, string expectedKey)
    {
        var options = Smtp();
        options.SmtpHost = host;
        options.SmtpPort = port;

        var result = Validate(options);

        Assert.False(result.Succeeded);
        Assert.Contains(result.Failures, failure => failure.Contains(expectedKey, StringComparison.Ordinal));
    }

    [Fact]
    public void Unknown_provider_is_rejected()
    {
        var options = Acs();
        options.Provider = (EmailProvider)42;

        var result = Validate(options);

        Assert.False(result.Succeeded);
        Assert.Contains(result.Failures, failure => failure.Contains("Email__Provider", StringComparison.Ordinal));
    }

    private sealed record ValidateResult(bool Succeeded, string[] Failures);

    private sealed class FakeEnvironment(string name) : IHostEnvironment
    {
        public string EnvironmentName { get; set; } = name;

        public string ApplicationName { get; set; } = "Tests";

        public string ContentRootPath { get; set; } = AppContext.BaseDirectory;

        public IFileProvider ContentRootFileProvider { get; set; } = new NullFileProvider();
    }
}