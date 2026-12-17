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
/// <c>POST /api/customers</c>, <c>GET</c> and <c>PUT /api/customers/{id}</c> (Story 2.1, Design Note 2.1-T2), the list
/// <c>GET /api/customers</c> (Story 2.2, Design Note 2.2-T2) with <c>?archived</c> and <c>archivedCount</c> (Design Note
/// 2.3-T5), and <c>POST /api/customers/{id}/archive</c> and <c>/restore</c>
/// (Story 2.3, Design Note 2.3-T2), with the isolation between Providers. The database tests run on the test SQL Server
/// container (<see cref="SqlServerTestDatabase"/>).
/// </summary>
public sealed class CustomersControllerTests
{
    private const string SignUpUrl = "/api/auth/sign-up";
    private const string CustomersUrl = "/api/customers";
    private const string Password = "Password1";

    private static readonly string[] OneWrongPhone = ["5552345678", "555 234"];
    private static readonly string[] EditedPhones = ["+1 555 999 8888"];
    private static readonly string[] FourPhones = ["1", "2", "3", "4"];
    private static readonly string[] SharedPhone = ["555 234 5678"];
    private static readonly string[] SharedAndAnotherOfTheFirst = ["555 234 5678", "555 345 6789"];
    private static readonly string[] DuplicatePhones1 = ["(555) 234-5678"];
    private static readonly string[] DuplicatePhones2 = ["(555) 777-1212"];
    private static readonly string[] DuplicatePhones3 = ["555 234 5678"];
    private static readonly string[] DuplicatePhones4 = ["555 777 1212"];
    private static readonly string[] DuplicatePhones5 = ["555-345-6789", "555-234-5678"];
    private static readonly string[] DuplicatePhones6 = ["555-777-1212"];
    private static readonly string[] DuplicatePhones7 = ["(555) 234-5678", "+1 555 345 6789"];
    private static readonly string[] UnsortedPhones = ["555 999 8888", "(555) 777-1212"];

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
        var readCard = await AssertOkNoStoreAsync(read);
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
            ["addresses", "archivedAt", "canBeDeleted", "email", "id", "name", "onSiteContactName", "onSiteContactPhone", "phones", "privateNotes", "version"],
            card.EnumerateObject().Select(property => property.Name).Order(StringComparer.Ordinal));
        Assert.Empty(card.GetProperty("phones").EnumerateArray());
        Assert.Empty(card.GetProperty("addresses").EnumerateArray());
        Assert.Equal(JsonValueKind.Null, card.GetProperty("onSiteContactName").ValueKind);
        Assert.Equal(JsonValueKind.Null, card.GetProperty("onSiteContactPhone").ValueKind);
        Assert.Equal(JsonValueKind.Null, card.GetProperty("privateNotes").ValueKind);
        Assert.Equal(JsonValueKind.Null, card.GetProperty("archivedAt").ValueKind);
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
            onSiteContactName = "Mike #2",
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

        var card = await AssertOkNoStoreAsync(response);
        Assert.Equal("Linda Carter", card.GetProperty("name").GetString());
        Assert.Equal(["5559998888"], Strings(card.GetProperty("phones")));
        var address = Assert.Single(card.GetProperty("addresses").EnumerateArray());
        Assert.Equal("Rental", address.GetProperty("label").GetString());
        Assert.Equal(JsonValueKind.Null, address.GetProperty("otherLabel").ValueKind);
        Assert.Equal(JsonValueKind.Null, card.GetProperty("onSiteContactName").ValueKind);
        Assert.Equal(JsonValueKind.Null, card.GetProperty("privateNotes").ValueKind);
        Assert.Equal(1, card.GetProperty("version").GetInt32());

        using var read = await SendAsync(client, provider, HttpMethod.Get, $"{CustomersUrl}/{id}");
        Assert.Equal(card.ToString(), (await AssertOkNoStoreAsync(read)).ToString());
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
        AssertFullCard(await AssertOkNoStoreAsync(read), expectedVersion: 0);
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
        var card = await AssertOkNoStoreAsync(read);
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
        AssertFullCard(await AssertOkNoStoreAsync(readB), expectedVersion: 0);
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

    // Archive and restore (2.3-T2)

    [Fact]
    public async Task Archive_and_restore_flow_raises_the_version_only_on_a_real_change()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var other = await SignUpAsync(client);
        var url = $"{CustomersUrl}/{await CreateAsync(client, provider)}";

        using var archived = await SendAsync(client, provider, HttpMethod.Post, $"{url}/archive");
        var archivedCard = await AssertOkNoStoreAsync(archived);
        Assert.Equal(1, archivedCard.GetProperty("version").GetInt32());
        Assert.NotEqual(JsonValueKind.Null, archivedCard.GetProperty("archivedAt").ValueKind);

        // A repeat and a read answer with the same card.
        using var repeated = await SendAsync(client, provider, HttpMethod.Post, $"{url}/archive");
        Assert.Equal(archivedCard.ToString(), (await AssertOkNoStoreAsync(repeated)).ToString());
        using var read = await SendAsync(client, provider, HttpMethod.Get, url);
        Assert.Equal(archivedCard.ToString(), (await AssertOkNoStoreAsync(read)).ToString());

        // The raised version stops a form that was open during the archive.
        using var stale = await SendAsync(client, provider, HttpMethod.Put, url, new { name = "Linda Carter", email = "l@example.com", version = 0 });
        Assert.Equal(HttpStatusCode.Conflict, stale.StatusCode);
        Assert.Equal(ErrorCodes.ChangedElsewhere, (await ReadJsonAsync(stale)).GetProperty("code").GetString());

        using var restored = await SendAsync(client, provider, HttpMethod.Post, $"{url}/restore");
        var restoredCard = await AssertOkNoStoreAsync(restored);
        Assert.Equal(2, restoredCard.GetProperty("version").GetInt32());
        Assert.Equal(JsonValueKind.Null, restoredCard.GetProperty("archivedAt").ValueKind);
        using var repeatedRestore = await SendAsync(client, provider, HttpMethod.Post, $"{url}/restore");
        Assert.Equal(restoredCard.ToString(), (await AssertOkNoStoreAsync(repeatedRestore)).ToString());

        using var edited = await SendAsync(client, provider, HttpMethod.Put, url, new { name = "Linda Carter", email = "l@example.com", version = 2 });
        Assert.Equal(3, (await AssertOkNoStoreAsync(edited)).GetProperty("version").GetInt32());

        // Another Provider's Customer is the same 404 as a missing one, on both endpoints.
        using var foreignArchive = await SendAsync(client, other, HttpMethod.Post, $"{url}/archive");
        using var foreignRestore = await SendAsync(client, other, HttpMethod.Post, $"{url}/restore");
        Assert.Equal(await AssertNotFoundProblemAsync(foreignArchive), await AssertNotFoundProblemAsync(foreignRestore));
    }

    // The duplicate phone check (2.1-T3)

    [Fact]
    public async Task Create_with_a_phone_of_another_Customer_returns_409_naming_it_and_saves_nothing()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var existing = await CreateAsync(client, provider);

        using var response = await SendAsync(client, provider, HttpMethod.Post, CustomersUrl, new { name = "Linda", email = "l@example.com", phones = DuplicatePhones1 });

        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
        Assert.True(response.Headers.CacheControl?.NoStore);
        var problem = await ReadJsonAsync(response);
        Assert.Equal(ErrorCodes.CustomerDuplicatePhone, problem.GetProperty("code").GetString());
        Assert.Equal(existing, problem.GetProperty("duplicate").GetProperty("id").GetGuid());
        Assert.Equal("Mary-Jane O'Brien", problem.GetProperty("duplicate").GetProperty("name").GetString());
        // The title never carries the name.
        Assert.DoesNotContain("Mary", problem.GetProperty("title").GetString());

        // Nothing was saved: the same body without that phone saves, and the only other Customer is the existing one.
        using var again = await SendAsync(client, provider, HttpMethod.Post, CustomersUrl, new { name = "Linda", email = "l@example.com", phones = DuplicatePhones2 });
        Assert.Equal(HttpStatusCode.Created, again.StatusCode);
    }

    [Fact]
    public async Task Create_with_save_anyway_saves_although_a_phone_is_used()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        await CreateAsync(client, provider);

        using var response = await SendAsync(client, provider, HttpMethod.Post, CustomersUrl, new { name = "Linda", email = "l@example.com", phones = DuplicatePhones3, saveAnyway = true });

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        Assert.Equal(["5552345678"], Strings((await ReadJsonAsync(response)).GetProperty("phones")));
    }

    [Fact]
    public async Task The_same_number_of_another_Provider_and_the_On_site_phone_are_not_duplicates()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var providerA = await SignUpAsync(client);
        var providerB = await SignUpAsync(client);
        await CreateAsync(client, providerA);

        using var ofAnotherProvider = await SendAsync(client, providerB, HttpMethod.Post, CustomersUrl, new { name = "Linda", email = "l@example.com", phones = DuplicatePhones3 });
        using var onSite = await SendAsync(client, providerA, HttpMethod.Post, CustomersUrl, new { name = "Linda", email = "l@example.com", onSiteContactPhone = "555 234 5678" });

        Assert.Equal(HttpStatusCode.Created, ofAnotherProvider.StatusCode);
        Assert.Equal(HttpStatusCode.Created, onSite.StatusCode);
    }

    [Fact]
    public async Task Edit_keeps_the_Customers_own_numbers_and_refuses_another_Customers_unless_save_anyway()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var own = await CreateAsync(client, provider);
        using var otherCreated = await SendAsync(client, provider, HttpMethod.Post, CustomersUrl, new { name = "Ana Ruiz", email = "a@example.com", phones = DuplicatePhones4 });
        var other = (await ReadJsonAsync(otherCreated)).GetProperty("id").GetGuid();

        // Its own numbers, in another format and order: not a duplicate.
        using var ownNumbers = await SendAsync(client, provider, HttpMethod.Put, $"{CustomersUrl}/{own}", new { name = "Linda", email = "l@example.com", phones = DuplicatePhones5, version = 0 });
        Assert.Equal(HttpStatusCode.OK, ownNumbers.StatusCode);

        // Ana's number: refused, and the card stays as it was.
        var withAnas = new { name = "Linda Again", email = "l@example.com", phones = DuplicatePhones6, version = 1 };
        using var refused = await SendAsync(client, provider, HttpMethod.Put, $"{CustomersUrl}/{own}", withAnas);
        Assert.Equal(HttpStatusCode.Conflict, refused.StatusCode);
        var problem = await ReadJsonAsync(refused);
        Assert.Equal(ErrorCodes.CustomerDuplicatePhone, problem.GetProperty("code").GetString());
        Assert.Equal(other, problem.GetProperty("duplicate").GetProperty("id").GetGuid());
        using var unchanged = await SendAsync(client, provider, HttpMethod.Get, $"{CustomersUrl}/{own}");
        var unchangedCard = await ReadJsonAsync(unchanged);
        Assert.Equal("Linda", unchangedCard.GetProperty("name").GetString());
        Assert.Equal(1, unchangedCard.GetProperty("version").GetInt32());

        // The same request with saveAnyway saves and raises the version.
        using var anyway = await SendAsync(client, provider, HttpMethod.Put, $"{CustomersUrl}/{own}", new { name = "Linda Again", email = "l@example.com", phones = DuplicatePhones6, version = 1, saveAnyway = true });
        Assert.Equal(HttpStatusCode.OK, anyway.StatusCode);
        Assert.Equal(2, (await ReadJsonAsync(anyway)).GetProperty("version").GetInt32());
    }

    [Fact]
    public async Task A_shared_number_saved_with_save_anyway_is_not_asked_about_again_on_an_edit()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        await CreateAsync(client, provider);
        using var sharing = await SendAsync(client, provider, HttpMethod.Post, CustomersUrl, new { name = "Ana Ruiz", email = "a@example.com", phones = SharedPhone, saveAnyway = true });
        var sharingId = (await ReadJsonAsync(sharing)).GetProperty("id").GetGuid();

        // Only the email changes: the shared number is not new to this Customer.
        using var emailOnly = await SendAsync(client, provider, HttpMethod.Put, $"{CustomersUrl}/{sharingId}", new { name = "Ana Ruiz", email = "new@example.com", phones = SharedPhone, version = 0 });
        Assert.Equal(HttpStatusCode.OK, emailOnly.StatusCode);

        // A number it does not have yet, which the first Customer has, is still a warning.
        using var addsOne = await SendAsync(client, provider, HttpMethod.Put, $"{CustomersUrl}/{sharingId}", new { name = "Ana Ruiz", email = "new@example.com", phones = SharedAndAnotherOfTheFirst, version = 1 });
        Assert.Equal(HttpStatusCode.Conflict, addsOne.StatusCode);
        Assert.Equal(ErrorCodes.CustomerDuplicatePhone, (await ReadJsonAsync(addsOne)).GetProperty("code").GetString());
    }

    [Fact]
    public async Task A_stale_edit_gets_changed_elsewhere_not_the_duplicate_warning()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var own = await CreateAsync(client, provider);
        using var otherCreated = await SendAsync(client, provider, HttpMethod.Post, CustomersUrl, new { name = "Ana Ruiz", email = "a@example.com", phones = DuplicatePhones4 });
        Assert.Equal(HttpStatusCode.Created, otherCreated.StatusCode);

        using var response = await SendAsync(client, provider, HttpMethod.Put, $"{CustomersUrl}/{own}", new { name = "Linda", email = "l@example.com", phones = DuplicatePhones4, version = 5 });

        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
        Assert.Equal(ErrorCodes.ChangedElsewhere, (await ReadJsonAsync(response)).GetProperty("code").GetString());
    }

    [Fact]
    public async Task List_returns_the_Providers_Customers_A_to_Z_with_their_email_phones_and_first_Address_only()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var bob = await CreateAsync(client, provider, new { name = "bob", email = "bob@example.com" });
        var mary = await CreateAsync(client, provider);
        var anna = await CreateAsync(client, provider, new
        {
            name = "Anna",
            email = "anna@example.com",
            phones = UnsortedPhones,
            addresses = new object[]
            {
                new { text = "7 Oak Ave", label = "Rental" },
                new { text = "12 Main St", label = "Home" },
            },
        });

        using var response = await SendAsync(client, provider, HttpMethod.Get, CustomersUrl);

        var list = await AssertOkNoStoreAsync(response);
        Assert.Equal(["archivedCount", "items"], list.EnumerateObject().Select(property => property.Name).Order(StringComparer.Ordinal));
        Assert.Equal(0, list.GetProperty("archivedCount").GetInt32());
        var items = list.GetProperty("items").EnumerateArray().ToArray();
        Assert.Equal([anna, bob, mary], items.Select(item => item.GetProperty("id").GetGuid()));
        foreach (var item in items)
        {
            // Never the On-site contact or the private notes.
            Assert.Equal(
                ["email", "firstAddress", "id", "name", "phones"],
                item.EnumerateObject().Select(property => property.Name).Order(StringComparer.Ordinal));
        }

        Assert.Equal("Anna", items[0].GetProperty("name").GetString());
        Assert.Equal("anna@example.com", items[0].GetProperty("email").GetString());
        Assert.Equal(["5559998888", "5557771212"], Strings(items[0].GetProperty("phones")));
        Assert.Equal("7 Oak Ave", items[0].GetProperty("firstAddress").GetString());
        Assert.Equal("bob", items[1].GetProperty("name").GetString());
        Assert.Equal("bob@example.com", items[1].GetProperty("email").GetString());
        Assert.Empty(items[1].GetProperty("phones").EnumerateArray());
        Assert.Equal(JsonValueKind.Null, items[1].GetProperty("firstAddress").ValueKind);
        Assert.Equal("Mary-Jane O'Brien", items[2].GetProperty("name").GetString());

        // Created through FullCard() as " mj@example.com ": the list returns it trimmed, as saved.
        Assert.Equal("mj@example.com", items[2].GetProperty("email").GetString());
        Assert.Equal(["5552345678", "5553456789"], Strings(items[2].GetProperty("phones")));
        Assert.Equal("12 Main St, Apt #4", items[2].GetProperty("firstAddress").GetString());
    }

    [Fact]
    public async Task List_never_includes_another_Providers_Customers_with_the_same_name_and_phone()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var providerA = await SignUpAsync(client);
        var providerB = await SignUpAsync(client);
        var customerOfA = await CreateAsync(client, providerA);
        var customerOfB = await CreateAsync(client, providerB, new { name = "Mary-Jane O'Brien", email = "other.provider@example.com", phones = SharedPhone });

        using var listA = await SendAsync(client, providerA, HttpMethod.Get, CustomersUrl);
        using var listB = await SendAsync(client, providerB, HttpMethod.Get, CustomersUrl);

        var bodyA = await AssertOkNoStoreAsync(listA);
        Assert.Equal(customerOfA, Assert.Single(bodyA.GetProperty("items").EnumerateArray()).GetProperty("id").GetGuid());
        Assert.Equal(customerOfB, Assert.Single((await AssertOkNoStoreAsync(listB)).GetProperty("items").EnumerateArray()).GetProperty("id").GetGuid());

        // Provider B's email never reaches Provider A.
        Assert.DoesNotContain("other.provider@example.com", bodyA.GetRawText(), StringComparison.Ordinal);
    }

    [Fact]
    public async Task List_for_a_Provider_with_no_Customers_is_empty()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);

        using var response = await SendAsync(client, provider, HttpMethod.Get, CustomersUrl);

        var list = await AssertOkNoStoreAsync(response);
        Assert.Empty(list.GetProperty("items").EnumerateArray());
        Assert.Equal(0, list.GetProperty("archivedCount").GetInt32());
    }

    [Fact]
    public async Task List_has_active_Customers_by_default_and_archived_ones_with_archived_true_with_the_same_archived_count()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var bob = await CreateAsync(client, provider, new { name = "Bob", email = "bob@example.com" });
        var anna = await CreateAsync(client, provider, new { name = "Anna", email = "anna@example.com" });
        var carl = await CreateAsync(client, provider, new { name = "Carl", email = "carl@example.com" });
        using (var archive = await SendAsync(client, provider, HttpMethod.Post, $"{CustomersUrl}/{carl}/archive"))
        {
            await AssertOkNoStoreAsync(archive);
        }

        using var byDefault = await SendAsync(client, provider, HttpMethod.Get, CustomersUrl);
        using var explicitFalse = await SendAsync(client, provider, HttpMethod.Get, $"{CustomersUrl}?archived=false");
        using var archivedList = await SendAsync(client, provider, HttpMethod.Get, $"{CustomersUrl}?archived=true");

        var active = await AssertOkNoStoreAsync(byDefault);
        Assert.Equal([anna, bob], Ids(active));
        Assert.Equal(1, active.GetProperty("archivedCount").GetInt32());
        var explicitFalseList = await AssertOkNoStoreAsync(explicitFalse);
        Assert.Equal([anna, bob], Ids(explicitFalseList));
        Assert.Equal(1, explicitFalseList.GetProperty("archivedCount").GetInt32());
        var archived = await AssertOkNoStoreAsync(archivedList);
        Assert.Equal([carl], Ids(archived));
        Assert.Equal(1, archived.GetProperty("archivedCount").GetInt32());

        // The archived rows carry the email too.
        Assert.Equal("carl@example.com", Assert.Single(archived.GetProperty("items").EnumerateArray()).GetProperty("email").GetString());

        // An archived Customer is still read by id.
        using var card = await SendAsync(client, provider, HttpMethod.Get, $"{CustomersUrl}/{carl}");
        Assert.NotEqual(JsonValueKind.Null, (await AssertOkNoStoreAsync(card)).GetProperty("archivedAt").ValueKind);

        // A restore brings it back to the default list.
        using (var restore = await SendAsync(client, provider, HttpMethod.Post, $"{CustomersUrl}/{carl}/restore"))
        {
            await AssertOkNoStoreAsync(restore);
        }

        using var afterRestore = await SendAsync(client, provider, HttpMethod.Get, CustomersUrl);
        var restored = await AssertOkNoStoreAsync(afterRestore);
        Assert.Equal([anna, bob, carl], Ids(restored));
        Assert.Equal(0, restored.GetProperty("archivedCount").GetInt32());
        using var emptyArchived = await SendAsync(client, provider, HttpMethod.Get, $"{CustomersUrl}?archived=true");
        Assert.Empty(Ids(await AssertOkNoStoreAsync(emptyArchived)));
    }

    [Fact]
    public async Task List_with_every_Customer_archived_is_empty_by_default_and_still_counts_them()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var anna = await CreateAsync(client, provider, new { name = "Anna", email = "anna@example.com" });
        using (var archive = await SendAsync(client, provider, HttpMethod.Post, $"{CustomersUrl}/{anna}/archive"))
        {
            await AssertOkNoStoreAsync(archive);
        }

        using var response = await SendAsync(client, provider, HttpMethod.Get, CustomersUrl);

        var list = await AssertOkNoStoreAsync(response);
        Assert.Empty(Ids(list));
        Assert.Equal(1, list.GetProperty("archivedCount").GetInt32());
    }

    [Fact]
    public async Task List_never_lists_or_counts_another_Providers_archived_Customers()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var other = await SignUpAsync(client);
        var own = await CreateAsync(client, provider, new { name = "Anna", email = "anna@example.com" });
        var foreign = await CreateAsync(client, other, new { name = "Anna", email = "anna@example.com" });
        using (var archive = await SendAsync(client, other, HttpMethod.Post, $"{CustomersUrl}/{foreign}/archive"))
        {
            await AssertOkNoStoreAsync(archive);
        }

        using var activeResponse = await SendAsync(client, provider, HttpMethod.Get, CustomersUrl);
        using var archivedResponse = await SendAsync(client, provider, HttpMethod.Get, $"{CustomersUrl}?archived=true");

        var active = await AssertOkNoStoreAsync(activeResponse);
        Assert.Equal([own], Ids(active));
        Assert.Equal(0, active.GetProperty("archivedCount").GetInt32());
        var archived = await AssertOkNoStoreAsync(archivedResponse);
        Assert.Empty(Ids(archived));
        Assert.Equal(0, archived.GetProperty("archivedCount").GetInt32());
    }

    [Fact]
    public async Task List_with_an_unreadable_archived_value_returns_validation_failed()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);

        using var response = await SendAsync(client, provider, HttpMethod.Get, $"{CustomersUrl}?archived=yes");

        // The binding fails before the action runs; no rows are read, so there is nothing personal to keep out of caches.
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal(ApiProblems.ContentType, response.Content.Headers.ContentType?.MediaType);
        Assert.Equal(ErrorCodes.ValidationFailed, (await ReadJsonAsync(response)).GetProperty("code").GetString());
    }

    [Theory]
    [InlineData("POST", CustomersUrl)]
    [InlineData("GET", CustomersUrl)]
    [InlineData("GET", "/api/customers/00000000-0000-0000-0000-000000000001")]
    [InlineData("PUT", "/api/customers/00000000-0000-0000-0000-000000000001")]
    [InlineData("DELETE", "/api/customers/00000000-0000-0000-0000-000000000001")]
    [InlineData("POST", "/api/customers/00000000-0000-0000-0000-000000000001/archive")]
    [InlineData("POST", "/api/customers/00000000-0000-0000-0000-000000000001/restore")]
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
        phones = DuplicatePhones7,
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

    private static async Task<Guid> CreateAsync(HttpClient client, SignedUpProvider provider, object? card = null)
    {
        using var created = await SendAsync(client, provider, HttpMethod.Post, CustomersUrl, card ?? FullCard());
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