using System.Net;
using System.Net.Http.Json;

using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;

using ServiceProvider.Api.Tests.TestSupport;

namespace ServiceProvider.Api.Tests;

/// <summary>Behind the Azure ingress the API must see the client's address and scheme, but only when the ingress itself says so.</summary>
public sealed class ForwardedHeadersTests
{
    private const string SignUpUrl = "/api/auth/sign-up";
    private const string IngressNetwork = "10.0.0.0/8";
    private const string Ingress = "10.1.2.3";
    private const string SomeoneElse = "198.51.100.9";

    // One permitted sign-up per client: the second request from the same client address is answered with 429.
    // An invalid email is answered with 400 before the database is touched.
    private static Dictionary<string, string?> OneAttempt(string? network) => new()
    {
        ["RateLimiting:SignUp:PermitLimit"] = "1",
        ["ForwardedHeaders:KnownNetworks:0"] = network,
    };

    private static WebApplicationFactory<Program> From(ApiFactory factory, string peer) =>
        factory.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
            services.AddSingleton<Microsoft.AspNetCore.Hosting.IStartupFilter>(new PeerAddressFilter(IPAddress.Parse(peer)))));

    private static async Task<HttpStatusCode> SignUpAsync(HttpClient client, string? forwardedFor = null, string? forwardedProto = null)
    {
        using var request = new HttpRequestMessage(HttpMethod.Post, SignUpUrl)
        {
            Content = JsonContent.Create(new { email = "not-an-email", password = "Password1" }),
        };
        if (forwardedFor is not null)
        {
            request.Headers.Add("X-Forwarded-For", forwardedFor);
        }

        if (forwardedProto is not null)
        {
            request.Headers.Add("X-Forwarded-Proto", forwardedProto);
        }

        using var response = await client.SendAsync(request, CancellationToken.None);
        return response.StatusCode;
    }

    [Fact]
    public async Task Clients_behind_the_trusted_ingress_are_counted_separately()
    {
        using var factory = new ApiFactory(settings: OneAttempt(IngressNetwork));
        using var app = From(factory, Ingress);
        using var client = app.CreateClient();

        Assert.Equal(HttpStatusCode.BadRequest, await SignUpAsync(client, "203.0.113.1"));
        Assert.Equal(HttpStatusCode.BadRequest, await SignUpAsync(client, "203.0.113.2"));
        Assert.Equal(HttpStatusCode.TooManyRequests, await SignUpAsync(client, "203.0.113.1"));
    }

    // Kestrel listens on IPv6, so in Azure the ingress arrives as an IPv4-mapped address (::ffff:100.100.0.42).
    [Fact]
    public async Task An_ingress_address_in_ipv4_mapped_form_is_trusted()
    {
        using var factory = new ApiFactory(settings: OneAttempt("100.100.0.0/16"));
        using var app = From(factory, "::ffff:100.100.0.42");
        using var client = app.CreateClient();

        Assert.Equal(HttpStatusCode.BadRequest, await SignUpAsync(client, "203.0.113.1"));
        Assert.Equal(HttpStatusCode.BadRequest, await SignUpAsync(client, "203.0.113.2"));
        Assert.Equal(HttpStatusCode.TooManyRequests, await SignUpAsync(client, "203.0.113.1"));
    }

    [Fact]
    public async Task A_fake_address_in_front_of_the_real_one_is_ignored()
    {
        using var factory = new ApiFactory(settings: OneAttempt(IngressNetwork));
        using var app = From(factory, Ingress);
        using var client = app.CreateClient();

        // The ingress appends the real client address; whatever the client sent comes before it.
        Assert.Equal(HttpStatusCode.BadRequest, await SignUpAsync(client, "9.9.9.9, 203.0.113.1"));
        Assert.Equal(HttpStatusCode.TooManyRequests, await SignUpAsync(client, "8.8.8.8, 203.0.113.1"));
    }

    [Fact]
    public async Task Headers_from_a_sender_outside_the_trusted_network_are_ignored()
    {
        using var factory = new ApiFactory(settings: OneAttempt(IngressNetwork));
        using var app = From(factory, SomeoneElse);
        using var client = app.CreateClient();

        Assert.Equal(HttpStatusCode.BadRequest, await SignUpAsync(client, "203.0.113.1"));
        Assert.Equal(HttpStatusCode.TooManyRequests, await SignUpAsync(client, "203.0.113.2"));
    }

    [Fact]
    public async Task Without_a_configured_network_the_headers_are_ignored()
    {
        using var factory = new ApiFactory(settings: OneAttempt(network: null));
        using var app = From(factory, Ingress);
        using var client = app.CreateClient();

        Assert.Equal(HttpStatusCode.BadRequest, await SignUpAsync(client, "203.0.113.1"));
        Assert.Equal(HttpStatusCode.TooManyRequests, await SignUpAsync(client, "203.0.113.2"));
    }

    [Fact]
    public async Task Hsts_is_sent_when_the_trusted_ingress_says_the_request_was_https()
    {
        using var factory = new ApiFactory("Staging", settings: OneAttempt(IngressNetwork));
        using var app = From(factory, Ingress);
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions
        {
            BaseAddress = new Uri("http://api.example.com"),
            AllowAutoRedirect = false,
        });
        using var request = new HttpRequestMessage(HttpMethod.Get, "/health/live");
        request.Headers.Add("X-Forwarded-Proto", "https");

        using var response = await client.SendAsync(request, CancellationToken.None);

        Assert.True(response.Headers.TryGetValues("Strict-Transport-Security", out var values));
        Assert.Equal("max-age=300", Assert.Single(values));
    }

    [Fact]
    public async Task Hsts_is_not_sent_for_a_forwarded_scheme_from_an_untrusted_sender()
    {
        using var factory = new ApiFactory("Staging", settings: OneAttempt(IngressNetwork));
        using var app = From(factory, SomeoneElse);
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions
        {
            BaseAddress = new Uri("http://api.example.com"),
            AllowAutoRedirect = false,
        });
        using var request = new HttpRequestMessage(HttpMethod.Get, "/health/live");
        request.Headers.Add("X-Forwarded-Proto", "https");

        using var response = await client.SendAsync(request, CancellationToken.None);

        Assert.False(response.Headers.Contains("Strict-Transport-Security"));
    }

    [Theory]
    [InlineData("10.0.0.0")]
    [InlineData("not-a-network")]
    public void A_network_that_is_not_in_cidr_form_stops_the_start(string network)
    {
        using var factory = new ApiFactory(settings: OneAttempt(network));

        var exception = Assert.ThrowsAny<Exception>(() => factory.CreateClient());

        Assert.Contains("ForwardedHeaders:KnownNetworks", exception.ToString(), StringComparison.Ordinal);
    }

    /// <summary>Gives the in-memory server a client address, as Kestrel does for a real connection.</summary>
    private sealed class PeerAddressFilter(IPAddress peer) : Microsoft.AspNetCore.Hosting.IStartupFilter
    {
        public Action<Microsoft.AspNetCore.Builder.IApplicationBuilder> Configure(Action<Microsoft.AspNetCore.Builder.IApplicationBuilder> next) =>
            app =>
            {
                app.Use((context, nextMiddleware) =>
                {
                    context.Connection.RemoteIpAddress = peer;
                    return nextMiddleware(context);
                });
                next(app);
            };
    }
}