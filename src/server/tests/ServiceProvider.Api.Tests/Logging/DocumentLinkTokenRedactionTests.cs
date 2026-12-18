using System.Net;
using System.Net.Http.Json;

using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

using ServiceProvider.Api.Extensions;
using ServiceProvider.Api.Logging;
using ServiceProvider.Api.Tests.TestSupport;
using ServiceProvider.Domain.Estimates;

namespace ServiceProvider.Api.Tests.Logging;

/// <summary>The token of a document's link is hidden in log text (Story 4.7, Design Note 4.7-T1, decision 6).</summary>
public sealed partial class DocumentLinkTokenRedactionTests
{
    [Fact]
    public void A_real_token_in_a_path_is_replaced_on_both_routes_and_the_rest_is_kept()
    {
        var token = DocumentLinkToken.New();

        Assert.Equal(
            "Request starting HTTP/1.1 GET https://h/api/public/estimates/{redacted} - -",
            DocumentLinkTokenRedactor.Redact($"Request starting HTTP/1.1 GET https://h/api/public/estimates/{token} - -"));
        Assert.Equal(
            "GET /api/public/estimates/{redacted}/version?x=1",
            DocumentLinkTokenRedactor.Redact($"GET /api/public/estimates/{token}/version?x=1"));
    }

    [Theory]
    [InlineData("GET /api/estimates/3f2a1c9e-0000-0000-0000-000000000000")]
    [InlineData("GET /api/public/estimates/")]
    [InlineData("Estimate E-0001 saved")]
    [InlineData("")]
    public void Other_text_is_not_changed(string text) => Assert.Equal(text, DocumentLinkTokenRedactor.Redact(text));

    [Fact]
    public void A_null_text_is_empty() => Assert.Equal(string.Empty, DocumentLinkTokenRedactor.Redact(null));

    [Theory]
    [InlineData("short")]
    [InlineData("AbCdEfGhIjKlMnOpQrSt-_")]
    [InlineData("AbCdEfGhIjKlMnOpQrSt-_AbCdEfGhIjKlMnOpQrSt-_")]
    public void A_token_is_hidden_whatever_its_length(string token) =>
        Assert.Equal("/api/public/estimates/{redacted}/version", DocumentLinkTokenRedactor.Redact($"/api/public/estimates/{token}/version"));

    [Fact]
    public void The_wrapper_gives_the_inner_provider_the_redacted_message_and_scope()
    {
        var token = DocumentLinkToken.New();
        var inner = new RecordingLoggerProvider();
        using var provider = new RedactingLoggerProvider(inner);

        var text = $"Request starting GET /api/public/estimates/{token}";

        provider.CreateLogger("Test").Log(LogLevel.Information, default, text, null, (message, _) => message);

        Assert.Contains("/api/public/estimates/{redacted}", inner.Text, StringComparison.Ordinal);
        Assert.DoesNotContain(token, inner.Text, StringComparison.Ordinal);
    }

    [Fact]
    public void The_wrapper_redacts_the_text_of_a_scope_for_a_provider_that_prints_scopes()
    {
        var token = DocumentLinkToken.New();
        var outer = new LoggerExternalScopeProvider();
        var inner = new ScopePrintingProvider();
        using var provider = new RedactingLoggerProvider(inner);
        provider.SetScopeProvider(outer);

        using var scope = outer.Push($"RequestPath: /api/public/estimates/{token}");
        var printed = new List<string>();
        inner.Scopes!.ForEachScope((each, list) => list.Add(each?.ToString() ?? string.Empty), printed);

        Assert.Equal(["RequestPath: /api/public/estimates/{redacted}"], printed);
    }

    [Fact]
    public async Task A_request_to_a_public_route_does_not_write_the_token_to_a_log_of_the_real_host()
    {
        var recorder = new RecordingLoggerProvider();
        using var factory = new ApiFactory(configureServices: services =>
        {
            services.AddSingleton<ILoggerProvider>(recorder);
            services.AddDocumentLinkTokenRedaction();
        });
        using var client = factory.CreateClient();
        const string Token = "UniqueTokenValue-1234";

        using var document = await client.GetAsync($"/api/public/estimates/{Token}");
        using var version = await client.GetAsync($"/api/public/estimates/{Token}/version");

        Assert.Equal(HttpStatusCode.NotFound, document.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, version.StatusCode);
        Assert.Contains("/api/public/estimates/{redacted}", recorder.Text, StringComparison.Ordinal);
        Assert.DoesNotContain(Token, recorder.Text, StringComparison.Ordinal);
    }

    [Fact]
    public void A_real_token_in_an_Invoice_path_is_replaced_on_both_routes_and_the_rest_is_kept()
    {
        var token = DocumentLinkToken.New();

        Assert.Equal(
            "Request starting HTTP/1.1 GET https://h/api/public/invoices/{redacted} - -",
            DocumentLinkTokenRedactor.Redact($"Request starting HTTP/1.1 GET https://h/api/public/invoices/{token} - -"));
        Assert.Equal(
            "GET /api/public/invoices/{redacted}/version?x=1",
            DocumentLinkTokenRedactor.Redact($"GET /api/public/invoices/{token}/version?x=1"));
    }

    [Theory]
    [InlineData("GET /api/invoices/3f2a1c9e-0000-0000-0000-000000000000")]
    [InlineData("GET /api/public/invoices/")]
    [InlineData("Invoice I-0001 saved")]
    public void Other_Invoice_text_is_not_changed(string text) => Assert.Equal(text, DocumentLinkTokenRedactor.Redact(text));

    [Theory]
    [InlineData("short")]
    [InlineData("AbCdEfGhIjKlMnOpQrSt-_")]
    [InlineData("AbCdEfGhIjKlMnOpQrSt-_AbCdEfGhIjKlMnOpQrSt-_")]
    public void An_Invoice_token_is_hidden_whatever_its_length(string token) =>
        Assert.Equal("/api/public/invoices/{redacted}/version", DocumentLinkTokenRedactor.Redact($"/api/public/invoices/{token}/version"));

    [Fact]
    public async Task A_request_to_a_public_Invoice_route_does_not_write_the_token_to_a_log_of_the_real_host()
    {
        var recorder = new RecordingLoggerProvider();
        using var factory = new ApiFactory(configureServices: services =>
        {
            services.AddSingleton<ILoggerProvider>(recorder);
            services.AddDocumentLinkTokenRedaction();
        });
        using var client = factory.CreateClient();
        const string Token = "UniqueInvoiceTokenValue-1234";

        using var document = await client.GetAsync($"/api/public/invoices/{Token}");
        using var version = await client.GetAsync($"/api/public/invoices/{Token}/version");
        using var pay = await client.PostAsJsonAsync($"/api/public/invoices/{Token}/pay", new { version = 0 });

        Assert.Equal(HttpStatusCode.NotFound, document.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, version.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, pay.StatusCode);
        Assert.Contains("/api/public/invoices/{redacted}/pay", recorder.Text, StringComparison.Ordinal);
        Assert.Contains("/api/public/invoices/{redacted}", recorder.Text, StringComparison.Ordinal);
        Assert.DoesNotContain(Token, recorder.Text, StringComparison.Ordinal);
    }

    [Fact]
    public async Task A_reject_request_to_a_public_Invoice_route_does_not_write_the_token_or_the_comment_to_a_log_of_the_real_host()
    {
        var recorder = new RecordingLoggerProvider();
        using var factory = new ApiFactory(configureServices: services =>
        {
            services.AddSingleton<ILoggerProvider>(recorder);
            services.AddDocumentLinkTokenRedaction();
        });
        using var client = factory.CreateClient();
        const string Token = "UniqueRejectTokenValue-5678";

        using var reject = await client.PostAsJsonAsync($"/api/public/invoices/{Token}/reject", new { version = 0, comment = "UniqueRejectCommentText" });

        Assert.Equal(HttpStatusCode.NotFound, reject.StatusCode);
        Assert.Contains("/api/public/invoices/{redacted}/reject", recorder.Text, StringComparison.Ordinal);
        Assert.DoesNotContain(Token, recorder.Text, StringComparison.Ordinal);
        Assert.DoesNotContain("UniqueRejectCommentText", recorder.Text, StringComparison.Ordinal);
    }

    private sealed class ScopePrintingProvider : ILoggerProvider, ISupportExternalScope
    {
        public IExternalScopeProvider? Scopes { get; private set; }

        public ILogger CreateLogger(string categoryName) => Microsoft.Extensions.Logging.Abstractions.NullLogger.Instance;

        public void SetScopeProvider(IExternalScopeProvider scopeProvider) => Scopes = scopeProvider;

        public void Dispose()
        {
        }
    }
}