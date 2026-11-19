using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;

using Microsoft.IdentityModel.JsonWebTokens;

using ServiceProvider.Api.Errors;
using ServiceProvider.Api.Tests.TestSupport;
using ServiceProvider.Infrastructure.Auth;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Api.Tests.Controllers;

/// <summary>
/// My Items: <c>POST</c> and <c>GET /api/catalog-items</c>, <c>GET</c>, <c>PUT</c> and <c>DELETE /api/catalog-items/{id}</c>
/// (Story 2.4, Design Note 2.4-T1a/T1b), with the isolation between Providers. The database tests run on the test SQL
/// Server container (<see cref="SqlServerTestDatabase"/>).
/// </summary>
public sealed class CatalogItemsControllerTests
{
    private const string SignUpUrl = "/api/auth/sign-up";
    private const string CatalogItemsUrl = "/api/catalog-items";
    private const string Password = "Password1";

    [Fact]
    public async Task Create_returns_201_with_the_item_and_its_Location_and_the_read_returns_the_same_item()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);

        using var created = await SendAsync(client, provider, HttpMethod.Post, CatalogItemsUrl, new
        {
            name = "  AC repair ",
            unitPrice = 150.5m,
            type = "Service",
            taxStatus = "Taxable",
        });

        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        Assert.True(created.Headers.CacheControl?.NoStore);
        var item = await ReadJsonAsync(created);
        var id = item.GetProperty("id").GetGuid();
        Assert.Equal($"/api/catalog-items/{id}", created.Headers.Location?.AbsolutePath);
        AssertItem(item, "AC repair", 150.5m, "Service", "Taxable", expectedVersion: 0);

        using var read = await SendAsync(client, provider, HttpMethod.Get, created.Headers.Location!.AbsolutePath);
        var readItem = await AssertOkNoStoreAsync(read);
        Assert.Equal(item.ToString(), readItem.ToString());
    }

    [Fact]
    public async Task Create_with_an_empty_body_returns_every_required_error_at_once()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);

        using var response = await SendAsync(client, provider, HttpMethod.Post, CatalogItemsUrl, new { });

        Assert.Equal(
            [
                ("name", ErrorCodes.CatalogItemNameRequired),
                ("unitPrice", ErrorCodes.CatalogItemPriceRequired),
                ("type", ErrorCodes.CatalogItemTypeRequired),
                ("taxStatus", ErrorCodes.CatalogItemTaxStatusRequired),
            ],
            await AssertValidationFailedAsync(response));
    }

    [Fact]
    public async Task Create_with_broken_rules_returns_each_code_on_its_field_and_saves_nothing()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);

        using var lineBreak = await SendAsync(client, provider, HttpMethod.Post, CatalogItemsUrl, new
        {
            name = "AC\nrepair",
            unitPrice = 1_000_000.00m,
            type = "Service",
            taxStatus = "Taxable",
        });
        Assert.Equal(
            [("name", ErrorCodes.CatalogItemNameInvalid), ("unitPrice", ErrorCodes.CatalogItemPriceOutOfRange)],
            await AssertValidationFailedAsync(lineBreak));

        using var tooLong = await SendAsync(client, provider, HttpMethod.Post, CatalogItemsUrl, new
        {
            name = new string('a', 101),
            unitPrice = 80.255m,
            type = "Material",
            taxStatus = "NotTaxable",
        });
        Assert.Equal(
            [("name", ErrorCodes.CatalogItemNameTooLong), ("unitPrice", ErrorCodes.CatalogItemPriceOutOfRange)],
            await AssertValidationFailedAsync(tooLong));

        using var list = await SendAsync(client, provider, HttpMethod.Get, CatalogItemsUrl);
        Assert.Empty((await AssertOkNoStoreAsync(list)).GetProperty("items").EnumerateArray());
    }

    // Passes with the stub already: model binding refuses the body before the action runs.
    [Fact]
    public async Task An_unknown_type_makes_the_body_unreadable_and_returns_validation_failed_without_field_errors()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);

        using var response = await SendAsync(client, provider, HttpMethod.Post, CatalogItemsUrl, new
        {
            name = "AC repair",
            unitPrice = 150m,
            type = "Labor",
            taxStatus = "Taxable",
        });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal(ErrorCodes.ValidationFailed, (await ReadJsonAsync(response)).GetProperty("code").GetString());
    }

    [Fact]
    public async Task Two_items_with_the_same_name_are_both_saved()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);

        var first = await CreateAsync(client, provider, Item("AC repair", 150m));
        var second = await CreateAsync(client, provider, Item("AC repair", 175m));

        Assert.NotEqual(first, second);
        using var list = await SendAsync(client, provider, HttpMethod.Get, CatalogItemsUrl);
        Assert.Equal(new[] { first, second }.Order(), Ids(await AssertOkNoStoreAsync(list)).Order());
    }

    [Fact]
    public async Task List_for_a_new_Provider_is_an_empty_items_list()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);

        using var response = await SendAsync(client, provider, HttpMethod.Get, CatalogItemsUrl);

        var list = await AssertOkNoStoreAsync(response);
        Assert.Equal(["items"], list.EnumerateObject().Select(property => property.Name));
        Assert.Empty(list.GetProperty("items").EnumerateArray());
    }

    [Fact]
    public async Task List_returns_every_item_with_its_fields()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var service = await CreateAsync(client, provider, Item("AC repair", 150m));
        var material = await CreateAsync(client, provider, new
        {
            name = "#2 filter",
            unitPrice = 999_999.99m,
            type = "Material",
            taxStatus = "NotTaxable",
        });

        using var response = await SendAsync(client, provider, HttpMethod.Get, CatalogItemsUrl);

        var items = (await AssertOkNoStoreAsync(response)).GetProperty("items").EnumerateArray()
            .ToDictionary(item => item.GetProperty("id").GetGuid());
        Assert.Equal(2, items.Count);
        AssertItem(items[service], "AC repair", 150m, "Service", "Taxable", expectedVersion: 0);
        AssertItem(items[material], "#2 filter", 999_999.99m, "Material", "NotTaxable", expectedVersion: 0);
    }

    [Fact]
    public async Task Edit_replaces_every_field_and_raises_the_version()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var id = await CreateAsync(client, provider, Item("AC repair", 150m));

        using var edited = await SendAsync(client, provider, HttpMethod.Put, $"{CatalogItemsUrl}/{id}", new
        {
            name = " 3/4\" pipe ",
            unitPrice = 0m,
            type = "Material",
            taxStatus = "NotTaxable",
            version = 0,
        });

        AssertItem(await AssertOkNoStoreAsync(edited), "3/4\" pipe", 0m, "Material", "NotTaxable", expectedVersion: 1);
        using var read = await SendAsync(client, provider, HttpMethod.Get, $"{CatalogItemsUrl}/{id}");
        AssertItem(await AssertOkNoStoreAsync(read), "3/4\" pipe", 0m, "Material", "NotTaxable", expectedVersion: 1);
    }

    [Fact]
    public async Task Edit_with_a_stale_version_returns_409_changed_elsewhere_and_changes_nothing()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var id = await CreateAsync(client, provider, Item("AC repair", 150m));
        using var first = await SendAsync(client, provider, HttpMethod.Put, $"{CatalogItemsUrl}/{id}", Edit("AC repair", 175m, version: 0));
        Assert.Equal(HttpStatusCode.OK, first.StatusCode);

        using var stale = await SendAsync(client, provider, HttpMethod.Put, $"{CatalogItemsUrl}/{id}", Edit("AC repair", 99m, version: 0));

        Assert.Equal(HttpStatusCode.Conflict, stale.StatusCode);
        Assert.Equal(ApiProblems.ContentType, stale.Content.Headers.ContentType?.MediaType);
        Assert.Equal(ErrorCodes.ChangedElsewhere, (await ReadJsonAsync(stale)).GetProperty("code").GetString());
        using var read = await SendAsync(client, provider, HttpMethod.Get, $"{CatalogItemsUrl}/{id}");
        AssertItem(await AssertOkNoStoreAsync(read), "AC repair", 175m, "Service", "Taxable", expectedVersion: 1);
    }

    [Fact]
    public async Task Delete_returns_204_and_the_item_is_gone_from_read_edit_delete_and_the_list()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var id = await CreateAsync(client, provider, Item("AC repair", 150m));
        var kept = await CreateAsync(client, provider, Item("Gutter cleaning", 95m));

        using var deleted = await SendAsync(client, provider, HttpMethod.Delete, $"{CatalogItemsUrl}/{id}");

        Assert.Equal(HttpStatusCode.NoContent, deleted.StatusCode);
        using var read = await SendAsync(client, provider, HttpMethod.Get, $"{CatalogItemsUrl}/{id}");
        await AssertNotFoundProblemAsync(read);
        using var edit = await SendAsync(client, provider, HttpMethod.Put, $"{CatalogItemsUrl}/{id}", Edit("AC repair", 175m, version: 0));
        await AssertNotFoundProblemAsync(edit);
        using var again = await SendAsync(client, provider, HttpMethod.Delete, $"{CatalogItemsUrl}/{id}");
        await AssertNotFoundProblemAsync(again);
        using var list = await SendAsync(client, provider, HttpMethod.Get, CatalogItemsUrl);
        Assert.Equal([kept], Ids(await AssertOkNoStoreAsync(list)));
    }

    [Fact]
    public async Task Another_Providers_item_returns_the_same_404_as_a_missing_id_on_read_edit_and_delete_and_stays_unchanged()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var providerA = await SignUpAsync(client);
        var providerB = await SignUpAsync(client);
        var id = await CreateAsync(client, providerA, Item("AC repair", 150m));
        var missing = $"{CatalogItemsUrl}/{Guid.NewGuid()}";

        using var missingRead = await SendAsync(client, providerB, HttpMethod.Get, missing);
        var missingBody = await AssertNotFoundProblemAsync(missingRead);

        using var read = await SendAsync(client, providerB, HttpMethod.Get, $"{CatalogItemsUrl}/{id}");
        Assert.Equal(missingBody, await AssertNotFoundProblemAsync(read));
        using var edit = await SendAsync(client, providerB, HttpMethod.Put, $"{CatalogItemsUrl}/{id}", Edit("Changed", 1m, version: 0));
        await AssertNotFoundProblemAsync(edit);
        using var delete = await SendAsync(client, providerB, HttpMethod.Delete, $"{CatalogItemsUrl}/{id}");
        await AssertNotFoundProblemAsync(delete);

        using var own = await SendAsync(client, providerA, HttpMethod.Get, $"{CatalogItemsUrl}/{id}");
        AssertItem(await AssertOkNoStoreAsync(own), "AC repair", 150m, "Service", "Taxable", expectedVersion: 0);
    }

    [Fact]
    public async Task List_never_includes_another_Providers_items()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var providerA = await SignUpAsync(client);
        var providerB = await SignUpAsync(client);
        await CreateAsync(client, providerA, Item("AC repair", 150m));
        var own = await CreateAsync(client, providerB, Item("AC repair", 150m));

        using var response = await SendAsync(client, providerB, HttpMethod.Get, CatalogItemsUrl);

        Assert.Equal([own], Ids(await AssertOkNoStoreAsync(response)));
    }

    // Passes with the stub already: the fallback authorization policy answers before any action runs.
    [Theory]
    [InlineData("POST", CatalogItemsUrl)]
    [InlineData("GET", CatalogItemsUrl)]
    [InlineData("GET", "/api/catalog-items/00000000-0000-0000-0000-000000000001")]
    [InlineData("PUT", "/api/catalog-items/00000000-0000-0000-0000-000000000001")]
    [InlineData("DELETE", "/api/catalog-items/00000000-0000-0000-0000-000000000001")]
    public async Task No_token_returns_401(string method, string path)
    {
        using var factory = new ApiFactory();
        using var client = factory.CreateClient();
        using var request = new HttpRequestMessage(new HttpMethod(method), path)
        {
            Content = method is "GET" or "DELETE" ? null : new StringContent("{}", Encoding.UTF8, "application/json"),
        };

        using var response = await client.SendAsync(request);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        using var problem = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.Equal(ErrorCodes.Unauthorized, problem.RootElement.GetProperty("code").GetString());
    }

    private static object Item(string name, decimal unitPrice) =>
        new { name, unitPrice, type = "Service", taxStatus = "Taxable" };

    private static object Edit(string name, decimal unitPrice, int version) =>
        new { name, unitPrice, type = "Service", taxStatus = "Taxable", version };

    private static void AssertItem(
        JsonElement item,
        string expectedName,
        decimal expectedUnitPrice,
        string expectedType,
        string expectedTaxStatus,
        int expectedVersion)
    {
        Assert.Equal(
            ["id", "name", "taxStatus", "type", "unitPrice", "version"],
            item.EnumerateObject().Select(property => property.Name).Order(StringComparer.Ordinal));
        Assert.Equal(expectedName, item.GetProperty("name").GetString());
        Assert.Equal(expectedUnitPrice, item.GetProperty("unitPrice").GetDecimal());
        Assert.Equal(expectedType, item.GetProperty("type").GetString());
        Assert.Equal(expectedTaxStatus, item.GetProperty("taxStatus").GetString());
        Assert.Equal(expectedVersion, item.GetProperty("version").GetInt32());
    }

    private static async Task<Guid> CreateAsync(HttpClient client, SignedUpProvider provider, object item)
    {
        using var created = await SendAsync(client, provider, HttpMethod.Post, CatalogItemsUrl, item);
        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        return (await ReadJsonAsync(created)).GetProperty("id").GetGuid();
    }

    private static async Task<HttpResponseMessage> SendAsync(
        HttpClient client,
        SignedUpProvider provider,
        HttpMethod method,
        string path,
        object? body = null)
    {
        using var request = new HttpRequestMessage(method, path)
        {
            Content = body is null ? null : JsonContent.Create(body),
        };
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", provider.AccessToken);
        return await client.SendAsync(request);
    }

    private static async Task<JsonElement> ReadJsonAsync(HttpResponseMessage response)
    {
        using var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        return json.RootElement.Clone();
    }

    /// <summary>Checks a 200 answer with <c>no-store</c> and returns its body.</summary>
    private static async Task<JsonElement> AssertOkNoStoreAsync(HttpResponseMessage response)
    {
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.True(response.Headers.CacheControl?.NoStore);
        return await ReadJsonAsync(response);
    }

    /// <summary>Checks a 400 <c>validation.failed</c> answer with <c>no-store</c> and returns its field errors.</summary>
    private static async Task<(string Field, string Code)[]> AssertValidationFailedAsync(HttpResponseMessage response)
    {
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal(ApiProblems.ContentType, response.Content.Headers.ContentType?.MediaType);
        Assert.True(response.Headers.CacheControl?.NoStore);
        using var problem = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.Equal(ErrorCodes.ValidationFailed, problem.RootElement.GetProperty("code").GetString());
        return
        [
            .. problem.RootElement.GetProperty("errors").EnumerateArray()
                .Select(error => (error.GetProperty("field").GetString()!, error.GetProperty("code").GetString()!)),
        ];
    }

    private static async Task<string> AssertNotFoundProblemAsync(HttpResponseMessage response)
    {
        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal(ApiProblems.ContentType, response.Content.Headers.ContentType?.MediaType);
        Assert.True(response.Headers.CacheControl?.NoStore);

        var body = await response.Content.ReadAsStringAsync();
        using var problem = JsonDocument.Parse(body);
        Assert.Equal(ErrorCodes.NotFound, problem.RootElement.GetProperty("code").GetString());
        return body;
    }

    private static Guid[] Ids(JsonElement list) => [.. list.GetProperty("items").EnumerateArray().Select(item => item.GetProperty("id").GetGuid())];

    private static async Task<ApiFactory> DatabaseFactoryAsync() =>
        new(connectionString: await SqlServerTestDatabase.GetConnectionStringAsync());

    /// <summary>Signs a new Provider up through the API; the Provider id is read from its access token.</summary>
    private static async Task<SignedUpProvider> SignUpAsync(HttpClient client)
    {
        var email = $"catalog.{Guid.NewGuid():N}@example.com";
        using var response = await client.PostAsJsonAsync(SignUpUrl, new { email, password = Password, timeZoneId = "America/Chicago" });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);

        var tokens = (await response.Content.ReadFromJsonAsync<Tokens>())!;
        var providerId = Guid.Parse(new JsonWebToken(tokens.AccessToken).GetClaim(JwtTokenService.ProviderIdClaim).Value);
        return new SignedUpProvider(providerId, tokens.AccessToken);
    }

    private sealed record SignedUpProvider(Guid Id, string AccessToken);

    private sealed record Tokens(string AccessToken, string RefreshToken);
}