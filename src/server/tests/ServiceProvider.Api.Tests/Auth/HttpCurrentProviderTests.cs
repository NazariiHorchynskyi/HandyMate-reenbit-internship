using System.Security.Claims;

using Microsoft.AspNetCore.Http;

using ServiceProvider.Api.Auth;
using ServiceProvider.Infrastructure.Auth;

namespace ServiceProvider.Api.Tests.Auth;

/// <summary>
/// The current Provider of a request (Design Note 4.8-T1, decision 1): the <c>provider_id</c> of the access token, except under
/// <c>/api/public</c>, where no route ever has a signed-in Provider, so the Customer's link acts as its Estimate's Provider.
/// </summary>
public sealed class HttpCurrentProviderTests
{
    private static readonly Guid ProviderId = Guid.NewGuid();

    [Theory]
    [InlineData("/api/public/estimates/AbCdEfGhIjKlMnOpQrSt-_/approve")]
    [InlineData("/api/public/estimates/AbCdEfGhIjKlMnOpQrSt-_")]
    [InlineData("/API/Public/estimates/x")]
    [InlineData("/api/public")]
    public void Under_api_public_a_valid_token_gives_no_Provider(string path)
    {
        Assert.Null(CurrentProvider(path).ProviderId);
    }

    [Theory]
    [InlineData("/api/estimates/123")]
    [InlineData("/api/publicity")]
    [InlineData("/api/jobs/public")]
    public void Elsewhere_the_Provider_is_the_one_of_the_token(string path)
    {
        Assert.Equal(ProviderId, CurrentProvider(path).ProviderId);
    }

    private static HttpCurrentProvider CurrentProvider(string path)
    {
        var context = new DefaultHttpContext
        {
            User = new ClaimsPrincipal(new ClaimsIdentity([new Claim(JwtTokenService.ProviderIdClaim, ProviderId.ToString())], "Bearer")),
        };
        context.Request.Path = path;
        return new HttpCurrentProvider(new HttpContextAccessor { HttpContext = context });
    }
}