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
/// <c>POST /api/customers</c>, <c>GET</c> and <c>PUT /api/customers/{id}</c> (Story 2.1, Design Note 2.1-T2), with the
/// isolation between Providers. The database tests run on the test SQL Server container (<see cref="SqlServerTestDatabase"/>).
/// </summary>
public sealed class CustomersControllerTests
{
    private const string SignUpUrl = "/api/auth/sign-up";
    private const string CustomersUrl = "/api/customers";
    private const string Password = "Password1";

    private static readonly string[] OneWrongPhone = ["5552345678", "555 234"];
    private static readonly string[] EditedPhones = ["+1 555 999 8888"];
    private static readonly string[] FourPhones = ["1", "2", "3", "4"];

    [Fact]
    public async Task Create_returns_201_with_the_card_and_its_Location_and_the_read_returns_the_same_card()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);

        using var created = await SendAsync(client, provider, HttpMethod.Post, CustomersUrl, FullCard());

        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        Assert.True(created.Headers.CacheControl?.NoStore);
        var card = await ReadJsonAsync(created);
        var id = card.GetProperty("id").GetGuid();
        Assert.Equal($"/api/customers/{id}", created.Headers.Location?.AbsolutePath);
        AssertFullCard(card, expectedVersion: 0);

        using var read = await SendAsync(client, provider, HttpMethod.Get, created.Headers.Location!.AbsolutePath);
        var readCard = await AssertCardAsync(read);
        Assert.Equal(card.ToString(), readCard.ToString());
    }

    [Fact]
    public async Task Create_with_only_a_name_and_an_email_returns_empty_lists_and_nulls()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);

        using var created = await SendAsync(client, provider, HttpMethod.Post, CustomersUrl, new { name = "Linda", email = "l@example.com" });

        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        var card = await ReadJsonAsync(created);
        Assert.Equal(
            ["addresses", "email", "id", "name", "onSiteContactName", "onSiteContactPhone", "phones", "privateNotes", "version"],
            card.EnumerateObject().Select(property => property.Name).Order(StringComparer.Ordinal));
        Assert.Empty(card.GetProperty("phones").EnumerateArray());
        Assert.Empty(card.GetProperty("addresses").EnumerateArray());
        Assert.Equal(JsonValueKind.Null, card.GetProperty("onSiteContactName").ValueKind);
        Assert.Equal(JsonValueKind.Null, card.GetProperty("onSiteContactPhone").ValueKind);
        Assert.Equal(JsonValueKind.Null, card.GetProperty("privateNotes").ValueKind);
    }

    [Fact]
    public async Task Create_with_invalid_fields_returns_every_field_error_at_once()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);

        using var response = await SendAsync(client, provider, HttpMethod.Post, CustomersUrl, new
        {
            name = "",
            email = "abc",
            phones = OneWrongPhone,
            addresses = new object[] { new { text = "5 Lake Rd", label = "Other", otherLabel = "" } },
            onSiteContactName = "Mike, tenant",
            privateNotes = new string('n', 1001),
        });

        Assert.Equal(
            [
                ("name", ErrorCodes.CustomerNameRequired),
                ("email", ErrorCodes.CustomerEmailInvalid),
                ("phones[1]", ErrorCodes.CustomerPhoneInvalid),
                ("addresses[0].otherLabel", ErrorCodes.CustomerOtherLabelRequired),
                ("onSiteContactName", ErrorCodes.CustomerNameInvalid),
                ("privateNotes", ErrorCodes.CustomerNotesTooLong),
            ],
            await AssertValidationFailedAsync(response));
    }

    [Fact]
    public async Task An_unknown_label_makes_the_body_unreadable_and_returns_validation_failed_without_field_errors()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);

        using var response = await SendAsync(client, provider, HttpMethod.Post, CustomersUrl, new
        {
            name = "Linda",
            email = "l@example.com",
            addresses = new object[] { new { text = "12 Main St", label = "Office" } },
        });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        using var problem = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.Equal(ErrorCodes.ValidationFailed, problem.RootElement.GetProperty("code").GetString());
    }

    [Fact]
    public async Task Edit_replaces_the_whole_card_and_raises_the_version()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var id = await CreateAsync(client, provider);

        using var response = await SendAsync(client, provider, HttpMethod.Put, $"{CustomersUrl}/{id}", new
        {
            name = "Linda Carter",
            email = "linda@example.com",
            phones = EditedPhones,
            addresses = new object[] { new { text = "7 Oak Ave", label = "Rental", otherLabel = "dropped" } },
            version = 0,
        });

        var card = await AssertCardAsync(response);
        Assert.Equal("Linda Carter", card.GetProperty("name").GetString());
        Assert.Equal(["5559998888"], Strings(card.GetProperty("phones")));
        var address = Assert.Single(card.GetProperty("addresses").EnumerateArray());
        Assert.Equal("Rental", address.GetProperty("label").GetString());
        Assert.Equal(JsonValueKind.Null, address.GetProperty("otherLabel").ValueKind);
        Assert.Equal(JsonValueKind.Null, card.GetProperty("onSiteContactName").ValueKind);
        Assert.Equal(JsonValueKind.Null, card.GetProperty("privateNotes").ValueKind);
        Assert.Equal(1, card.GetProperty("version").GetInt32());

        using var read = await SendAsync(client, provider, HttpMethod.Get, $"{CustomersUrl}/{id}");
        Assert.Equal(card.ToString(), (await AssertCardAsync(read)).ToString());
    }

    [Fact]
    public async Task Edit_with_invalid_fields_returns_400_and_changes_nothing()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var id = await CreateAsync(client, provider);

        using var response = await SendAsync(client, provider, HttpMethod.Put, $"{CustomersUrl}/{id}", new
        {
            name = "Linda",
            email = (string?)null,
            phones = FourPhones,
            version = 0,
        });

        Assert.Equal(
            [("email", ErrorCodes.CustomerEmailRequired), ("phones", ErrorCodes.CustomerTooManyPhones)],
            await AssertValidationFailedAsync(response));
        using var read = await SendAsync(client, provider, HttpMethod.Get, $"{CustomersUrl}/{id}");
        AssertFullCard(await AssertCardAsync(read), expectedVersion: 0);
    }

    [Fact]
    public async Task Edit_with_a_stale_version_returns_409_changed_elsewhere()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var id = await CreateAsync(client, provider);
        using (var firstEdit = await SendAsync(client, provider, HttpMethod.Put, $"{CustomersUrl}/{id}", new { name = "First", email = "l@example.com", version = 0 }))
        {
            Assert.Equal(HttpStatusCode.OK, firstEdit.StatusCode);
        }

        // Another device still has version 0.
        using var response = await SendAsync(client, provider, HttpMethod.Put, $"{CustomersUrl}/{id}", new { name = "Second", email = "l@example.com", version = 0 });

        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
        Assert.Equal(ApiProblems.ContentType, response.Content.Headers.ContentType?.MediaType);
        Assert.True(response.Headers.CacheControl?.NoStore);
        using var problem = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.Equal(ErrorCodes.ChangedElsewhere, problem.RootElement.GetProperty("code").GetString());

        using var read = await SendAsync(client, provider, HttpMethod.Get, $"{CustomersUrl}/{id}");
        var card = await AssertCardAsync(read);
        Assert.Equal("First", card.GetProperty("name").GetString());
        Assert.Equal(1, card.GetProperty("version").GetInt32());
    }

    [Fact]
    public async Task Edit_with_the_version_as_a_string_is_refused()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var id = await CreateAsync(client, provider);

        using var response = await SendAsync(client, provider, HttpMethod.Put, $"{CustomersUrl}/{id}", new { name = "Linda", email = "l@example.com", version = "0" });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Another_Providers_Customer_returns_the_same_404_as_a_missing_id_on_read_and_edit_and_stays_unchanged()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var providerA = await SignUpAsync(client);
        var providerB = await SignUpAsync(client);
        var customerOfB = await CreateAsync(client, providerB);
        var edit = new { name = "Changed by A", email = "a@example.com", version = 0 };

        using var foreignRead = await SendAsync(client, providerA, HttpMethod.Get, $"{CustomersUrl}/{customerOfB}");
        using var missingRead = await SendAsync(client, providerA, HttpMethod.Get, $"{CustomersUrl}/{Guid.NewGuid()}");
        using var foreignEdit = await SendAsync(client, providerA, HttpMethod.Put, $"{CustomersUrl}/{customerOfB}", edit);
        using var missingEdit = await SendAsync(client, providerA, HttpMethod.Put, $"{CustomersUrl}/{Guid.NewGuid()}", edit);

        var missingBody = await AssertNotFoundProblemAsync(missingRead);
        Assert.Equal(missingBody, await AssertNotFoundProblemAsync(foreignRead));
        Assert.Equal(missingBody, await AssertNotFoundProblemAsync(foreignEdit));
        Assert.Equal(missingBody, await AssertNotFoundProblemAsync(missingEdit));

        using var readB = await SendAsync(client, providerB, HttpMethod.Get, $"{CustomersUrl}/{customerOfB}");
        AssertFullCard(await AssertCardAsync(readB), expectedVersion: 0);
    }

    [Fact]
    public async Task A_body_cannot_choose_the_owner()
    {
        // A providerId in the body is not part of the contract and is ignored: the Customer belongs to the signed-in Provider.
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var providerA = await SignUpAsync(client);
        var providerB = await SignUpAsync(client);

        using var created = await SendAsync(client, providerA, HttpMethod.Post, CustomersUrl, new { name = "Linda", email = "l@example.com", providerId = providerB.Id });
        var id = (await ReadJsonAsync(created)).GetProperty("id").GetGuid();

        using var readA = await SendAsync(client, providerA, HttpMethod.Get, $"{CustomersUrl}/{id}");
        using var readB = await SendAsync(client, providerB, HttpMethod.Get, $"{CustomersUrl}/{id}");
        Assert.Equal(HttpStatusCode.OK, readA.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, readB.StatusCode);
    }

    [Theory]
    [InlineData("POST", CustomersUrl)]
    [InlineData("GET", "/api/customers/00000000-0000-0000-0000-000000000001")]
    [InlineData("PUT", "/api/customers/00000000-0000-0000-0000-000000000001")]
    public async Task No_token_returns_401(string method, string path)
    {
        using var factory = new ApiFactory();
        using var client = factory.CreateClient();
        using var request = new HttpRequestMessage(new HttpMethod(method), path)
        {
            Content = method == "GET" ? null : new StringContent("{}", Encoding.UTF8, "application/json"),
        };

        using var response = await client.SendAsync(request);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        using var problem = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.Equal(ErrorCodes.Unauthorized, problem.RootElement.GetProperty("code").GetString());
    }

    private static object FullCard() => new
    {
        name = "  Mary-Jane   O’Brien ",
        email = " mj@example.com ",
        phones = new[] { "(555) 234-5678", "+1 555 345 6789" },
        addresses = new object[]
        {
            new { text = " 12  Main St, Apt #4 ", label = "Home" },
            new { text = "5 Lake Rd", label = "Other", otherLabel = "Lake house" },
        },
        onSiteContactName = "Mike",
        onSiteContactPhone = "555.456.7890",
        privateNotes = "Dog in yard, side gate",
    };

    private static void AssertFullCard(JsonElement card, int expectedVersion)
    {
        Assert.Equal("Mary-Jane O'Brien", card.GetProperty("name").GetString());
        Assert.Equal("mj@example.com", card.GetProperty("email").GetString());
        Assert.Equal(["5552345678", "5553456789"], Strings(card.GetProperty("phones")));
        var addresses = card.GetProperty("addresses").EnumerateArray().ToArray();
        Assert.Equal(2, addresses.Length);
        Assert.Equal("12 Main St, Apt #4", addresses[0].GetProperty("text").GetString());
        Assert.Equal("Home", addresses[0].GetProperty("label").GetString());
        Assert.Equal(JsonValueKind.Null, addresses[0].GetProperty("otherLabel").ValueKind);
        Assert.Equal("Other", addresses[1].GetProperty("label").GetString());
        Assert.Equal("Lake house", addresses[1].GetProperty("otherLabel").GetString());
        Assert.Equal("Mike", card.GetProperty("onSiteContactName").GetString());
        Assert.Equal("5554567890", card.GetProperty("onSiteContactPhone").GetString());
        Assert.Equal("Dog in yard, side gate", card.GetProperty("privateNotes").GetString());
        Assert.Equal(expectedVersion, card.GetProperty("version").GetInt32());
    }

    private static async Task<Guid> CreateAsync(HttpClient client, SignedUpProvider provider)
    {
        using var created = await SendAsync(client, provider, HttpMethod.Post, CustomersUrl, FullCard());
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

    /// <summary>Checks a 200 card answer with <c>no-store</c> and returns its body.</summary>
    private static async Task<JsonElement> AssertCardAsync(HttpResponseMessage response)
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

    private static string[] Strings(JsonElement array) => [.. array.EnumerateArray().Select(item => item.GetString()!)];

    private static async Task<ApiFactory> DatabaseFactoryAsync() =>
        new(connectionString: await SqlServerTestDatabase.GetConnectionStringAsync());

    /// <summary>Signs a new Provider up through the API; the Provider id is read from its access token.</summary>
    private static async Task<SignedUpProvider> SignUpAsync(HttpClient client)
    {
        var email = $"customers.{Guid.NewGuid():N}@example.com";
        using var response = await client.PostAsJsonAsync(SignUpUrl, new { email, password = Password, timeZoneId = "America/Chicago" });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);

        var tokens = (await response.Content.ReadFromJsonAsync<Tokens>())!;
        var providerId = Guid.Parse(new JsonWebToken(tokens.AccessToken).GetClaim(JwtTokenService.ProviderIdClaim).Value);
        return new SignedUpProvider(providerId, tokens.AccessToken);
    }

    private sealed record SignedUpProvider(Guid Id, string AccessToken);

    private sealed record Tokens(string AccessToken, string RefreshToken);
}