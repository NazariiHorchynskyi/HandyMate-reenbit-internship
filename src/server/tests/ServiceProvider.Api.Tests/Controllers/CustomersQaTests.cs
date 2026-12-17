using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;

using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

using ServiceProvider.Api.Tests.TestSupport;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Api.Tests.Controllers;

/// <summary>
/// QA black-box tests for 2.1-T2 (issue #116): POST, GET and PUT of one Customer card (Story 2.1).
/// Written from the task card, Story 2.1, the handoff and openapi.json only; error codes are the strings from openapi.json.
/// Each test signs up its own Providers in the shared container database (see SqlServerTestDatabase).
/// V3 (nothing is saved on a POST 400) is manual: no endpoint lists Customers yet.
/// </summary>
public sealed class CustomersQaTests
{
    private const string SignUpUrl = "/api/auth/sign-up";
    private const string CustomersUrl = "/api/customers";
    private const string Password = "Password1";
    private const string TimeZone = "America/Chicago";
    private const string ValidPhone = "(555) 234-5678";
    private const string ValidPhoneDigits = "5552345678";

    // C1: create a full card, then read the same card back from Location (version 0).
    [Fact]
    public async Task C1_Created_card_is_read_back_the_same()
    {
        using var factory = await CreateFactoryAsync();
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);
        var body = FullBody();

        using var response = await PostAsync(client, user, body);

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var created = await ReadJsonAsync(response);
        var id = created.GetProperty("id").GetGuid();
        Assert.NotEqual(Guid.Empty, id);
        Assert.Equal(0, created.GetProperty("version").GetInt32());
        AssertFullCard(created);

        var location = response.Headers.Location;
        Assert.NotNull(location);
        var path = location.IsAbsoluteUri ? location.PathAndQuery : location.OriginalString;
        Assert.Equal($"{CustomersUrl}/{id}", path, StringComparer.OrdinalIgnoreCase);

        using var read = await SendAsync(client, HttpMethod.Get, path, user.AccessToken);
        Assert.Equal(HttpStatusCode.OK, read.StatusCode);
        var card = await ReadJsonAsync(read);
        Assert.Equal(id, card.GetProperty("id").GetGuid());
        Assert.Equal(0, card.GetProperty("version").GetInt32());
        AssertFullCard(card);
    }

    // C2: only the name and the email: empty lists and null optional fields.
    [Fact]
    public async Task C2_Card_with_only_name_and_email_is_created()
    {
        using var factory = await CreateFactoryAsync();
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);

        var card = await CreateAsync(client, user, MinimalBody());

        Assert.Equal("John Smith", card.GetProperty("name").GetString());
        Assert.Equal("john.smith@example.com", card.GetProperty("email").GetString());
        Assert.Empty(card.GetProperty("phones").EnumerateArray());
        Assert.Empty(card.GetProperty("addresses").EnumerateArray());
        Assert.Equal(JsonValueKind.Null, card.GetProperty("onSiteContactName").ValueKind);
        Assert.Equal(JsonValueKind.Null, card.GetProperty("onSiteContactPhone").ValueKind);
        Assert.Equal(JsonValueKind.Null, card.GetProperty("privateNotes").ValueKind);
    }

    // C3: PUT replaces the whole card: lists as sent, optional fields left out are cleared, version + 1.
    [Fact]
    public async Task C3_Edit_replaces_the_whole_card_and_raises_version_by_one()
    {
        using var factory = await CreateFactoryAsync();
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);
        var id = (await CreateAsync(client, user, FullBody())).GetProperty("id").GetGuid();

        var edit = MinimalBody();
        edit["name"] = "Jane Doe";
        edit["email"] = "jane.doe@example.com";
        edit["phones"] = new[] { "312-555-0199", ValidPhone };
        edit["addresses"] = new[] { Address("9 Elm Rd", "Work") };
        edit["version"] = 0;

        using var response = await PutAsync(client, user, id, edit);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var answer = await ReadJsonAsync(response);
        Assert.Equal(1, answer.GetProperty("version").GetInt32());

        var card = await GetCardAsync(client, user, id);
        Assert.Equal(1, card.GetProperty("version").GetInt32());
        Assert.Equal("Jane Doe", card.GetProperty("name").GetString());
        Assert.Equal("jane.doe@example.com", card.GetProperty("email").GetString());
        Assert.Equal(["3125550199", ValidPhoneDigits], Phones(card));
        Assert.Equal([("9 Elm Rd", "Work", (string?)null)], Addresses(card));
        Assert.Equal(JsonValueKind.Null, card.GetProperty("onSiteContactName").ValueKind);
        Assert.Equal(JsonValueKind.Null, card.GetProperty("onSiteContactPhone").ValueKind);
        Assert.Equal(JsonValueKind.Null, card.GetProperty("privateNotes").ValueKind);
    }

    // C4: every edit raises the version by exactly 1.
    [Fact]
    public async Task C4_Each_edit_raises_version_by_one()
    {
        using var factory = await CreateFactoryAsync();
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);
        var id = (await CreateAsync(client, user, MinimalBody())).GetProperty("id").GetGuid();

        for (var version = 0; version < 2; version++)
        {
            var edit = MinimalBody();
            edit["name"] = version == 0 ? "First Edit" : "Second Edit";
            edit["version"] = version;
            using var response = await PutAsync(client, user, id, edit);
            Assert.Equal(HttpStatusCode.OK, response.StatusCode);
            Assert.Equal(version + 1, (await ReadJsonAsync(response)).GetProperty("version").GetInt32());
        }

        var card = await GetCardAsync(client, user, id);
        Assert.Equal(2, card.GetProperty("version").GetInt32());
        Assert.Equal("Second Edit", card.GetProperty("name").GetString());
    }

    // P1: phones typed in common formats are saved as 10 digits; a leading +1 or 1 is removed.
    [Theory]
    [InlineData("5552345678")]
    [InlineData("555 234 5678")]
    [InlineData("(555) 234-5678")]
    [InlineData("555.234.5678")]
    [InlineData("555-234-5678")]
    [InlineData("+1 555 234 5678")]
    [InlineData("+15552345678")]
    [InlineData("1-555-234-5678")]
    [InlineData("+1 (555) 234-5678")]
    public async Task P1_Phone_formats_are_saved_as_10_digits(string phone)
    {
        using var factory = await CreateFactoryAsync();
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);
        var body = MinimalBody();
        body["phones"] = new[] { phone };

        var card = await CreateAsync(client, user, body);

        Assert.Equal([ValidPhoneDigits], Phones(card));
        Assert.Equal([ValidPhoneDigits], Phones(await GetCardAsync(client, user, card.GetProperty("id").GetGuid())));
    }

    // P2: the On-site contact phone follows the same rule.
    [Fact]
    public async Task P2_On_site_contact_phone_is_saved_as_10_digits()
    {
        using var factory = await CreateFactoryAsync();
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);
        var body = MinimalBody();
        body["onSiteContactPhone"] = "+1 (555) 234-5678";

        var card = await CreateAsync(client, user, body);

        Assert.Equal(ValidPhoneDigits, card.GetProperty("onSiteContactPhone").GetString());
    }

    // P3: a wrong phone in the second place returns customer.phone_invalid on phones[1].
    [Theory]
    [InlineData("555-1234")]
    [InlineData("55523456789")]
    [InlineData("+44 20 7946 0958")]
    [InlineData("abc")]
    public async Task P3_Wrong_phone_returns_phone_invalid_on_its_index(string phone)
    {
        using var factory = await CreateFactoryAsync();
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);
        var body = MinimalBody();
        body["phones"] = new[] { ValidPhone, phone };

        using var response = await PostAsync(client, user, body);

        await AssertValidationErrorsAsync(response, ("phones[1]", "customer.phone_invalid"));
    }

    // P4: 3 phones and 3 Addresses are the limit and are accepted.
    [Fact]
    public async Task P4_Three_phones_and_three_addresses_are_accepted()
    {
        using var factory = await CreateFactoryAsync();
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);
        var body = MinimalBody();
        body["phones"] = new[] { "5552345678", "3125550199", "2125550123" };
        body["addresses"] = new[] { Address("1 A St", "Home"), Address("2 B St", "Rental"), Address("3 C St", "Work") };

        var card = await CreateAsync(client, user, body);

        Assert.Equal(3, card.GetProperty("phones").GetArrayLength());
        Assert.Equal(3, card.GetProperty("addresses").GetArrayLength());
    }

    // P5: a 4th phone returns customer.too_many_phones on phones.
    [Fact]
    public async Task P5_Four_phones_return_too_many_phones()
    {
        using var factory = await CreateFactoryAsync();
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);
        var body = MinimalBody();
        body["phones"] = new[] { "5552345678", "3125550199", "2125550123", "4155550111" };

        using var response = await PostAsync(client, user, body);

        await AssertValidationErrorsAsync(response, ("phones", "customer.too_many_phones"));
    }

    // P6: a 4th Address returns customer.too_many_addresses on addresses.
    [Fact]
    public async Task P6_Four_addresses_return_too_many_addresses()
    {
        using var factory = await CreateFactoryAsync();
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);
        var body = MinimalBody();
        body["addresses"] = new[] { Address("1 A St", "Home"), Address("2 B St", "Rental"), Address("3 C St", "Work"), Address("4 D St", "Home") };

        using var response = await PostAsync(client, user, body);

        await AssertValidationErrorsAsync(response, ("addresses", "customer.too_many_addresses"));
    }

    // P7: the US phone rule (team decision, Nazarii, 2026-11-16, F1): 10 digits whose area code or exchange
    // starts with 0 or 1 are invalid and get customer.phone_invalid.
    [Theory]
    [InlineData("055 234 5678")]
    [InlineData("555 134 5678")]
    public async Task P7_Ten_digits_with_area_code_or_exchange_starting_with_0_or_1_return_phone_invalid(string phone)
    {
        using var factory = await CreateFactoryAsync();
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);
        var body = MinimalBody();
        body["phones"] = new[] { phone };

        using var response = await PostAsync(client, user, body);

        await AssertValidationErrorsAsync(response, ("phones[0]", "customer.phone_invalid"));
    }

    // N1: letters with accents, spaces, - ' and . are accepted and saved as sent.
    [Theory]
    [InlineData("José Núñez")]
    [InlineData("Zoë Brontë")]
    [InlineData("Mary-Jane O'Neil")]
    [InlineData("Dr. John Smith")]
    public async Task N1_Names_with_accents_and_allowed_marks_are_saved(string name)
    {
        using var factory = await CreateFactoryAsync();
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);
        var body = MinimalBody();
        body["name"] = name;

        var card = await CreateAsync(client, user, body);

        Assert.Equal(name, card.GetProperty("name").GetString());
    }

    // N2: a curly apostrophe is cleaned up to a straight one (the name is cleaned up like an Address).
    [Fact]
    public async Task N2_Curly_apostrophe_in_a_name_is_saved_straight()
    {
        using var factory = await CreateFactoryAsync();
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);
        var body = MinimalBody();
        body["name"] = "Pat O’Neil";

        var card = await CreateAsync(client, user, body);

        Assert.Equal("Pat O'Neil", card.GetProperty("name").GetString());
    }

    // N3: BA decision (Tanya, 16.11): Customer Name uses the Business name characters, so digits, & and , are
    // accepted and saved as sent.
    [Theory]
    [InlineData("John 2")]
    [InlineData("Smith & Sons")]
    [InlineData("Oak Street Rentals, LLC")]
    [InlineData("3M Property")]
    public async Task N3_Business_names_with_digits_and_marks_are_saved(string name)
    {
        using var factory = await CreateFactoryAsync();
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);
        var body = MinimalBody();
        body["name"] = name;

        var card = await CreateAsync(client, user, body);

        Assert.Equal(name, card.GetProperty("name").GetString());
    }

    // N3: a sign outside the Business name characters, or no letter or digit at all, still returns
    // customer.name_invalid.
    [Theory]
    [InlineData("John #2")]
    [InlineData("a@b")]
    [InlineData("-.'")]
    public async Task N3_Name_with_other_marks_or_no_letter_or_digit_returns_name_invalid(string name)
    {
        using var factory = await CreateFactoryAsync();
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);
        var body = MinimalBody();
        body["name"] = name;

        using var response = await PostAsync(client, user, body);

        await AssertValidationErrorsAsync(response, ("name", "customer.name_invalid"));
    }

    // N4: an empty, blank or missing name returns customer.name_required.
    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData(null)]
    public async Task N4_Empty_name_returns_name_required(string? name)
    {
        using var factory = await CreateFactoryAsync();
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);
        var body = MinimalBody();
        body["name"] = name;

        using var response = await PostAsync(client, user, body);

        await AssertValidationErrorsAsync(response, ("name", "customer.name_required"));
    }

    // N5: 100 characters are saved in full; 101 return customer.too_long on name.
    [Fact]
    public async Task N5_Name_of_100_characters_is_saved_and_101_is_too_long()
    {
        using var factory = await CreateFactoryAsync();
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);
        var body = MinimalBody();
        body["name"] = new string('a', 100);

        var card = await CreateAsync(client, user, body);
        Assert.Equal(new string('a', 100), card.GetProperty("name").GetString());

        body["name"] = new string('a', 101);
        using var response = await PostAsync(client, user, body);
        await AssertValidationErrorsAsync(response, ("name", "customer.too_long"));
    }

    // M1: an empty, blank or missing email returns customer.email_required.
    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData(null)]
    public async Task M1_Empty_email_returns_email_required(string? email)
    {
        using var factory = await CreateFactoryAsync();
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);
        var body = MinimalBody();
        body["email"] = email;

        using var response = await PostAsync(client, user, body);

        await AssertValidationErrorsAsync(response, ("email", "customer.email_required"));
    }

    // M2: a wrong email returns customer.email_invalid.
    [Theory]
    [InlineData("abc")]
    [InlineData("name@")]
    [InlineData("@example.com")]
    [InlineData("a b@example.com")]
    public async Task M2_Wrong_email_returns_email_invalid(string email)
    {
        using var factory = await CreateFactoryAsync();
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);
        var body = MinimalBody();
        body["email"] = email;

        using var response = await PostAsync(client, user, body);

        await AssertValidationErrorsAsync(response, ("email", "customer.email_invalid"));
    }

    // AD1: an Address with # is accepted.
    [Fact]
    public async Task AD1_Address_with_hash_is_saved()
    {
        using var factory = await CreateFactoryAsync();
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);
        var body = MinimalBody();
        body["addresses"] = new[] { Address("12 Main St, Apt #4", "Home") };

        var card = await CreateAsync(client, user, body);

        Assert.Equal([("12 Main St, Apt #4", "Home", (string?)null)], Addresses(card));
    }

    // AD2: 250 characters are saved in full; 251 return customer.too_long on addresses[0].text.
    [Fact]
    public async Task AD2_Address_of_250_characters_is_saved_and_251_is_too_long()
    {
        using var factory = await CreateFactoryAsync();
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);
        var body = MinimalBody();
        body["addresses"] = new[] { Address(new string('a', 250), "Home") };

        var card = await CreateAsync(client, user, body);
        Assert.Equal(new string('a', 250), Addresses(card)[0].Text);

        body["addresses"] = new[] { Address(new string('a', 251), "Home") };
        using var response = await PostAsync(client, user, body);
        await AssertValidationErrorsAsync(response, ("addresses[0].text", "customer.too_long"));
    }

    // AD3: Other without its label returns customer.other_label_required on addresses[0].otherLabel.
    [Theory]
    [InlineData(null)]
    [InlineData("")]
    public async Task AD3_Other_without_its_label_returns_other_label_required(string? otherLabel)
    {
        using var factory = await CreateFactoryAsync();
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);
        var body = MinimalBody();
        body["addresses"] = new[] { Address("12 Main St", "Other", otherLabel) };

        using var response = await PostAsync(client, user, body);

        await AssertValidationErrorsAsync(response, ("addresses[0].otherLabel", "customer.other_label_required"));
    }

    // AD4: an Other label of 20 characters is saved; 21 return customer.too_long on addresses[0].otherLabel.
    [Fact]
    public async Task AD4_Other_label_of_20_characters_is_saved_and_21_is_too_long()
    {
        using var factory = await CreateFactoryAsync();
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);
        var body = MinimalBody();
        body["addresses"] = new[] { Address("12 Main St", "Other", new string('b', 20)) };

        var card = await CreateAsync(client, user, body);
        Assert.Equal([("12 Main St", "Other", (string?)new string('b', 20))], Addresses(card));

        body["addresses"] = new[] { Address("12 Main St", "Other", new string('b', 21)) };
        using var response = await PostAsync(client, user, body);
        await AssertValidationErrorsAsync(response, ("addresses[0].otherLabel", "customer.too_long"));
    }

    // AD5: the Other label text is ignored with any other label and saved as null.
    [Fact]
    public async Task AD5_Other_label_text_is_ignored_with_home()
    {
        using var factory = await CreateFactoryAsync();
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);
        var body = MinimalBody();
        body["addresses"] = new[] { Address("12 Main St", "Home", "Lake house") };

        var card = await CreateAsync(client, user, body);

        Assert.Equal([("12 Main St", "Home", (string?)null)], Addresses(card));
    }

    // AD6: an empty Address, an Address without a label and an Address with other marks return their own codes.
    [Fact]
    public async Task AD6_Empty_unlabelled_and_invalid_addresses_return_their_own_codes()
    {
        using var factory = await CreateFactoryAsync();
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);
        var body = MinimalBody();
        body["addresses"] = new[] { Address("", "Home"), Address("12 Main St", null), Address("a@b <x>", "Work") };

        using var response = await PostAsync(client, user, body);

        await AssertValidationErrorsAsync(
            response,
            ("addresses[0].text", "customer.address_required"),
            ("addresses[1].label", "customer.address_label_required"),
            ("addresses[2].text", "customer.address_invalid"));
    }

    // O1-O3: an On-site contact with only a name, only a phone, or neither is accepted.
    [Theory]
    [InlineData("Maria Lopez", null)]
    [InlineData(null, ValidPhone)]
    [InlineData(null, null)]
    public async Task O1_O3_On_site_contact_with_a_name_a_phone_or_neither_is_saved(string? name, string? phone)
    {
        using var factory = await CreateFactoryAsync();
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);
        var body = MinimalBody();
        body["onSiteContactName"] = name;
        body["onSiteContactPhone"] = phone;

        var card = await CreateAsync(client, user, body);

        Assert.Equal(name, card.GetProperty("onSiteContactName").GetString());
        Assert.Equal(phone is null ? null : ValidPhoneDigits, card.GetProperty("onSiteContactPhone").GetString());
    }

    // O4: the On-site contact follows the Name and Phone rules, each error on its own field. BA decision (Tanya, 16.11):
    // Customer Name uses the Business name characters, so digits are allowed now and the wrong name has # instead.
    [Fact]
    public async Task O4_Wrong_on_site_contact_returns_errors_on_its_fields()
    {
        using var factory = await CreateFactoryAsync();
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);
        var body = MinimalBody();
        body["onSiteContactName"] = "Maria #2";
        body["onSiteContactPhone"] = "abc";

        using var response = await PostAsync(client, user, body);

        await AssertValidationErrorsAsync(
            response,
            ("onSiteContactName", "customer.name_invalid"),
            ("onSiteContactPhone", "customer.phone_invalid"));
    }

    // PN1: private notes of 1,000 characters are saved and come back on the card.
    [Fact]
    public async Task PN1_Notes_of_1000_characters_come_back_on_the_card()
    {
        using var factory = await CreateFactoryAsync();
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);
        var notes = new string('n', 1000);
        var body = MinimalBody();
        body["privateNotes"] = notes;

        var created = await CreateAsync(client, user, body);
        var card = await GetCardAsync(client, user, created.GetProperty("id").GetGuid());

        Assert.Equal(notes, created.GetProperty("privateNotes").GetString());
        Assert.Equal(notes, card.GetProperty("privateNotes").GetString());
    }

    // PN2: private notes of 1,001 characters return customer.notes_too_long.
    [Fact]
    public async Task PN2_Notes_of_1001_characters_return_notes_too_long()
    {
        using var factory = await CreateFactoryAsync();
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);
        var body = MinimalBody();
        body["privateNotes"] = new string('n', 1001);

        using var response = await PostAsync(client, user, body);

        await AssertValidationErrorsAsync(response, ("privateNotes", "customer.notes_too_long"));
    }

    // V1: every field error comes back at once, each on its own field.
    [Fact]
    public async Task V1_Every_field_error_comes_back_at_once()
    {
        using var factory = await CreateFactoryAsync();
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);
        var body = InvalidBody();

        using var response = await PostAsync(client, user, body);

        await AssertValidationErrorsAsync(response, InvalidBodyErrors);
    }

    // V2: an edit with field errors returns them all and leaves the card and its version unchanged.
    [Fact]
    public async Task V2_Edit_with_errors_leaves_the_card_unchanged()
    {
        using var factory = await CreateFactoryAsync();
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);
        var id = (await CreateAsync(client, user, FullBody())).GetProperty("id").GetGuid();
        var body = InvalidBody();
        body["version"] = 0;

        using var response = await PutAsync(client, user, id, body);

        await AssertValidationErrorsAsync(response, InvalidBodyErrors);
        var card = await GetCardAsync(client, user, id);
        Assert.Equal(0, card.GetProperty("version").GetInt32());
        AssertFullCard(card);
    }

    // X1: an edit from an old version returns 409 resource.changed_elsewhere and the card stays as the first edit left it.
    [Fact]
    public async Task X1_Edit_from_an_old_version_returns_409_and_changes_nothing()
    {
        using var factory = await CreateFactoryAsync();
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);
        var id = (await CreateAsync(client, user, MinimalBody())).GetProperty("id").GetGuid();
        var first = MinimalBody();
        first["name"] = "First Device";
        first["version"] = 0;
        using (var response = await PutAsync(client, user, id, first))
        {
            Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        }

        var stale = MinimalBody();
        stale["name"] = "Second Device";
        stale["version"] = 0;
        using var conflict = await PutAsync(client, user, id, stale);

        var problem = await ReadProblemAsync(conflict, HttpStatusCode.Conflict);
        Assert.Equal("resource.changed_elsewhere", problem.GetProperty("code").GetString());
        var card = await GetCardAsync(client, user, id);
        Assert.Equal("First Device", card.GetProperty("name").GetString());
        Assert.Equal(1, card.GetProperty("version").GetInt32());
    }

    // X2: a version newer than the card's returns 409 too.
    [Fact]
    public async Task X2_Edit_from_a_future_version_returns_409()
    {
        using var factory = await CreateFactoryAsync();
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);
        var id = (await CreateAsync(client, user, MinimalBody())).GetProperty("id").GetGuid();
        var edit = MinimalBody();
        edit["name"] = "From The Future";
        edit["version"] = 5;

        using var response = await PutAsync(client, user, id, edit);

        var problem = await ReadProblemAsync(response, HttpStatusCode.Conflict);
        Assert.Equal("resource.changed_elsewhere", problem.GetProperty("code").GetString());
        var card = await GetCardAsync(client, user, id);
        Assert.Equal("John Smith", card.GetProperty("name").GetString());
        Assert.Equal(0, card.GetProperty("version").GetInt32());
    }

    // I1: another Provider's Customer on GET returns the same 404 body as an id that does not exist.
    [Fact]
    public async Task I1_Another_providers_customer_on_get_returns_the_same_404_as_an_unknown_id()
    {
        using var factory = await CreateFactoryAsync();
        using var client = factory.CreateClient();
        var owner = await SignUpAsync(client);
        var intruder = await SignUpAsync(client);
        var id = (await CreateAsync(client, owner, FullBody())).GetProperty("id").GetGuid();

        using var foreign = await SendAsync(client, HttpMethod.Get, CustomerUrl(id), intruder.AccessToken);
        using var unknown = await SendAsync(client, HttpMethod.Get, CustomerUrl(Guid.NewGuid()), intruder.AccessToken);

        var foreignProblem = await ReadProblemAsync(foreign, HttpStatusCode.NotFound);
        Assert.Equal("resource.not_found", foreignProblem.GetProperty("code").GetString());
        Assert.False(foreignProblem.TryGetProperty("errors", out _));
        Assert.Equal(HttpStatusCode.NotFound, unknown.StatusCode);
        Assert.Equal(await unknown.Content.ReadAsStringAsync(), await foreign.Content.ReadAsStringAsync());
    }

    // I2: another Provider's Customer on PUT returns the same 404 body as an unknown id and the card stays unchanged.
    [Fact]
    public async Task I2_Another_providers_customer_on_put_returns_404_and_changes_nothing()
    {
        using var factory = await CreateFactoryAsync();
        using var client = factory.CreateClient();
        var owner = await SignUpAsync(client);
        var intruder = await SignUpAsync(client);
        var id = (await CreateAsync(client, owner, FullBody())).GetProperty("id").GetGuid();
        var edit = MinimalBody();
        edit["name"] = "Hijacked";
        edit["version"] = 0;

        using var foreign = await PutAsync(client, intruder, id, edit);
        using var unknown = await PutAsync(client, intruder, Guid.NewGuid(), edit);

        var problem = await ReadProblemAsync(foreign, HttpStatusCode.NotFound);
        Assert.Equal("resource.not_found", problem.GetProperty("code").GetString());
        Assert.Equal(HttpStatusCode.NotFound, unknown.StatusCode);
        Assert.Equal(await unknown.Content.ReadAsStringAsync(), await foreign.Content.ReadAsStringAsync());
        var card = await GetCardAsync(client, owner, id);
        Assert.Equal(0, card.GetProperty("version").GetInt32());
        AssertFullCard(card);
    }

    // I3: a providerId in the POST body cannot choose the owner: either the body is refused, or the card belongs to the caller.
    [Fact]
    public async Task I3_Provider_id_in_the_create_body_cannot_choose_the_owner()
    {
        using var factory = await CreateFactoryAsync();
        using var client = factory.CreateClient();
        var victim = await SignUpAsync(client);
        var caller = await SignUpAsync(client);
        var body = MinimalBody();
        body["providerId"] = victim.ProviderId;

        using var response = await PostAsync(client, caller, body);

        if (response.StatusCode == HttpStatusCode.BadRequest)
        {
            return;
        }

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var id = (await ReadJsonAsync(response)).GetProperty("id").GetGuid();
        await GetCardAsync(client, caller, id);
        using var victimRead = await SendAsync(client, HttpMethod.Get, CustomerUrl(id), victim.AccessToken);
        Assert.Equal(HttpStatusCode.NotFound, victimRead.StatusCode);
    }

    // I4: a providerId in the PUT body cannot move the card to another Provider.
    [Fact]
    public async Task I4_Provider_id_in_the_edit_body_cannot_move_the_card()
    {
        using var factory = await CreateFactoryAsync();
        using var client = factory.CreateClient();
        var owner = await SignUpAsync(client);
        var other = await SignUpAsync(client);
        var id = (await CreateAsync(client, owner, MinimalBody())).GetProperty("id").GetGuid();
        var edit = MinimalBody();
        edit["providerId"] = other.ProviderId;
        edit["version"] = 0;

        using (await PutAsync(client, owner, id, edit))
        {
        }

        await GetCardAsync(client, owner, id);
        using var otherRead = await SendAsync(client, HttpMethod.Get, CustomerUrl(id), other.AccessToken);
        Assert.Equal(HttpStatusCode.NotFound, otherRead.StatusCode);
    }

    // S1: no token or a broken token returns 401 auth.unauthorized on POST, GET and PUT, and changes nothing.
    [Theory]
    [InlineData(null)]
    [InlineData("garbage")]
    public async Task S1_Calls_without_a_valid_session_return_401(string? token)
    {
        using var factory = await CreateFactoryAsync();
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);
        var id = (await CreateAsync(client, user, FullBody())).GetProperty("id").GetGuid();
        var edit = MinimalBody();
        edit["version"] = 0;

        using var create = await SendAsync(client, HttpMethod.Post, CustomersUrl, token, MinimalBody());
        using var read = await SendAsync(client, HttpMethod.Get, CustomerUrl(id), token);
        using var update = await SendAsync(client, HttpMethod.Put, CustomerUrl(id), token, edit);

        foreach (var response in new[] { create, read, update })
        {
            var problem = await ReadProblemAsync(response, HttpStatusCode.Unauthorized);
            Assert.Equal("auth.unauthorized", problem.GetProperty("code").GetString());
        }

        var card = await GetCardAsync(client, user, id);
        Assert.Equal(0, card.GetProperty("version").GetInt32());
        AssertFullCard(card);
    }

    // S2: the card answers (POST 201, GET 200, PUT 200) have Cache-Control: no-store.
    [Fact]
    public async Task S2_Card_answers_have_cache_control_no_store()
    {
        using var factory = await CreateFactoryAsync();
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);

        using var create = await PostAsync(client, user, FullBody());
        Assert.Equal(HttpStatusCode.Created, create.StatusCode);
        var id = (await ReadJsonAsync(create)).GetProperty("id").GetGuid();
        using var read = await SendAsync(client, HttpMethod.Get, CustomerUrl(id), user.AccessToken);
        var edit = FullBody();
        edit["version"] = 0;
        using var update = await PutAsync(client, user, id, edit);

        Assert.Equal(HttpStatusCode.OK, read.StatusCode);
        Assert.Equal(HttpStatusCode.OK, update.StatusCode);
        Assert.True(create.Headers.CacheControl?.NoStore, "POST: Cache-Control: no-store");
        Assert.True(read.Headers.CacheControl?.NoStore, "GET: Cache-Control: no-store");
        Assert.True(update.Headers.CacheControl?.NoStore, "PUT: Cache-Control: no-store");
    }

    // S3: a Customer with no Jobs can be deleted (Story 2.3, the rules of 17 Dec 2026): DELETE removes the card.
    [Fact]
    public async Task S3_Delete_removes_a_Customer_with_no_Jobs()
    {
        using var factory = await CreateFactoryAsync();
        using var client = factory.CreateClient();
        var user = await SignUpAsync(client);
        var id = (await CreateAsync(client, user, FullBody())).GetProperty("id").GetGuid();

        using var response = await SendAsync(client, HttpMethod.Delete, CustomerUrl(id), user.AccessToken);

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        using var read = await SendAsync(client, HttpMethod.Get, CustomerUrl(id), user.AccessToken);
        Assert.Equal(HttpStatusCode.NotFound, read.StatusCode);
    }

    // L1: no name, email, phone, Address, On-site contact or notes reach the logs on create, read, edit, delete, 400, 404 and 409.
    [Fact]
    public async Task L1_No_customer_data_in_the_logs()
    {
        var logs = new RecordingLoggerProvider();
        using var factory = new ApiFactory(
            connectionString: await SqlServerTestDatabase.GetConnectionStringAsync(),
            configureServices: services => services.AddSingleton<ILoggerProvider>(logs));
        using var client = factory.CreateClient();
        var owner = await SignUpAsync(client);
        var intruder = await SignUpAsync(client);
        var marker = Letters();
        var name = $"Qaname {marker}";
        var email = $"qa.secret.{marker}@example.com";
        var phone = $"55523{Random.Shared.Next(10000, 99999)}";
        var contactName = $"Qacontact {marker}";
        var contactPhone = $"31255{Random.Shared.Next(10000, 99999)}";
        var address = $"77 {marker} Lane #9";
        var otherLabel = $"Qa {marker[..10]}";
        var notes = $"Gate code private note {marker}";
        var body = MinimalBody();
        body["name"] = name;
        body["email"] = email;
        body["phones"] = new[] { phone };
        body["addresses"] = new[] { Address(address, "Other", otherLabel) };
        body["onSiteContactName"] = contactName;
        body["onSiteContactPhone"] = contactPhone;
        body["privateNotes"] = notes;

        var id = (await CreateAsync(client, owner, body)).GetProperty("id").GetGuid();
        await GetCardAsync(client, owner, id);
        body["version"] = 0;
        using (var edit = await PutAsync(client, owner, id, body))
        {
            Assert.Equal(HttpStatusCode.OK, edit.StatusCode);
        }

        using (var conflict = await PutAsync(client, owner, id, body))
        {
            Assert.Equal(HttpStatusCode.Conflict, conflict.StatusCode);
        }

        using (var foreign = await PutAsync(client, intruder, id, body))
        {
            Assert.Equal(HttpStatusCode.NotFound, foreign.StatusCode);
        }

        var invalid = new Dictionary<string, object?>(body) { ["phones"] = new[] { phone, "abc" }, ["version"] = 1 };
        using (var badRequest = await PutAsync(client, owner, id, invalid))
        {
            Assert.Equal(HttpStatusCode.BadRequest, badRequest.StatusCode);
        }

        using (var foreignDelete = await SendAsync(client, HttpMethod.Delete, CustomerUrl(id), intruder.AccessToken))
        {
            Assert.Equal(HttpStatusCode.NotFound, foreignDelete.StatusCode);
        }

        using (var deleted = await SendAsync(client, HttpMethod.Delete, CustomerUrl(id), owner.AccessToken))
        {
            Assert.Equal(HttpStatusCode.NoContent, deleted.StatusCode);
        }

        var text = logs.Text;
        Assert.NotEmpty(text);
        foreach (var value in new[] { marker, name, email, phone, contactName, contactPhone, address, otherLabel, notes, "Gate code" })
        {
            Assert.DoesNotContain(value, text, StringComparison.OrdinalIgnoreCase);
        }
    }

    private static readonly (string Field, string Code)[] InvalidBodyErrors =
    [
        ("addresses[0].otherLabel", "customer.other_label_required"),
        ("email", "customer.email_invalid"),
        ("name", "customer.name_required"),
        ("phones[1]", "customer.phone_invalid"),
        ("privateNotes", "customer.notes_too_long"),
    ];

    private sealed record TestUser(string Email, string AccessToken, Guid ProviderId);

    private static async Task<ApiFactory> CreateFactoryAsync() =>
        new(connectionString: await SqlServerTestDatabase.GetConnectionStringAsync());

    private static async Task<TestUser> SignUpAsync(HttpClient client)
    {
        var email = $"qa.customers.{Guid.NewGuid():N}@example.com";
        using var response = await client.PostAsJsonAsync(SignUpUrl, new { email, password = Password, timeZoneId = TimeZone });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var token = (await ReadJsonAsync(response)).GetProperty("accessToken").GetString()!;
        using var me = await SendAsync(client, HttpMethod.Get, "/api/me", token);
        Assert.Equal(HttpStatusCode.OK, me.StatusCode);
        return new TestUser(email, token, (await ReadJsonAsync(me)).GetProperty("providerId").GetGuid());
    }

    private static Dictionary<string, object?> MinimalBody() => new()
    {
        ["name"] = "John Smith",
        ["email"] = "john.smith@example.com",
        ["phones"] = Array.Empty<string>(),
        ["addresses"] = Array.Empty<object>(),
        ["onSiteContactName"] = null,
        ["onSiteContactPhone"] = null,
        ["privateNotes"] = null,
    };

    private static Dictionary<string, object?> FullBody() => new()
    {
        ["name"] = "José Núñez",
        ["email"] = "jose.nunez@example.com",
        ["phones"] = new[] { ValidPhone, "+1 312 555 0199", "212.555.0123" },
        ["addresses"] = new[]
        {
            Address("12 Main St, Apt #4", "Home"),
            Address("88 Ocean Ave", "Rental"),
            Address("5 Pine Rd", "Other", "Lake house"),
        },
        ["onSiteContactName"] = "Maria Lopez",
        ["onSiteContactPhone"] = "(415) 555-0111",
        ["privateNotes"] = "Gate code 1234. Dog in the yard.",
    };

    private static Dictionary<string, object?> InvalidBody()
    {
        var body = MinimalBody();
        body["name"] = "";
        body["email"] = "abc";
        body["phones"] = new[] { ValidPhone, "abc" };
        body["addresses"] = new[] { Address("12 Main St", "Other") };
        body["privateNotes"] = new string('n', 1001);
        return body;
    }

    private static void AssertFullCard(JsonElement card)
    {
        Assert.Equal("José Núñez", card.GetProperty("name").GetString());
        Assert.Equal("jose.nunez@example.com", card.GetProperty("email").GetString());
        Assert.Equal([ValidPhoneDigits, "3125550199", "2125550123"], Phones(card));
        Assert.Equal(
            [("12 Main St, Apt #4", "Home", (string?)null), ("88 Ocean Ave", "Rental", null), ("5 Pine Rd", "Other", "Lake house")],
            Addresses(card));
        Assert.Equal("Maria Lopez", card.GetProperty("onSiteContactName").GetString());
        Assert.Equal("4155550111", card.GetProperty("onSiteContactPhone").GetString());
        Assert.Equal("Gate code 1234. Dog in the yard.", card.GetProperty("privateNotes").GetString());
    }

    private static object Address(string text, string? label, string? otherLabel = null) => new { text, label, otherLabel };

    private static string Letters() =>
        new([.. Guid.NewGuid().ToString("N").Select(c => (char)('a' + (c % 26)))]);

    private static string CustomerUrl(Guid id) => $"{CustomersUrl}/{id}";

    private static Task<HttpResponseMessage> PostAsync(HttpClient client, TestUser user, object body) =>
        SendAsync(client, HttpMethod.Post, CustomersUrl, user.AccessToken, body);

    private static Task<HttpResponseMessage> PutAsync(HttpClient client, TestUser user, Guid id, object body) =>
        SendAsync(client, HttpMethod.Put, CustomerUrl(id), user.AccessToken, body);

    private static async Task<JsonElement> CreateAsync(HttpClient client, TestUser user, object body)
    {
        using var response = await PostAsync(client, user, body);
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return await ReadJsonAsync(response);
    }

    private static async Task<JsonElement> GetCardAsync(HttpClient client, TestUser user, Guid id)
    {
        using var response = await SendAsync(client, HttpMethod.Get, CustomerUrl(id), user.AccessToken);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return await ReadJsonAsync(response);
    }

    private static async Task<HttpResponseMessage> SendAsync(
        HttpClient client, HttpMethod method, string url, string? token, object? body = null)
    {
        using var request = new HttpRequestMessage(method, url);
        if (token is not null)
        {
            request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        }

        if (body is not null)
        {
            request.Content = JsonContent.Create(body);
        }

        return await client.SendAsync(request);
    }

    private static async Task<JsonElement> ReadJsonAsync(HttpResponseMessage response)
    {
        using var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        return json.RootElement.Clone();
    }

    private static async Task<JsonElement> ReadProblemAsync(HttpResponseMessage response, HttpStatusCode expectedStatus)
    {
        Assert.Equal(expectedStatus, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        var problem = await ReadJsonAsync(response);
        Assert.Equal((int)expectedStatus, problem.GetProperty("status").GetInt32());
        return problem;
    }

    private static async Task AssertValidationErrorsAsync(HttpResponseMessage response, params (string Field, string Code)[] expected)
    {
        var problem = await ReadProblemAsync(response, HttpStatusCode.BadRequest);
        Assert.Equal("validation.failed", problem.GetProperty("code").GetString());
        Assert.Equal(expected.Order().ToArray(), FieldErrors(problem).Order().ToArray());
    }

    private static string[] Phones(JsonElement card) =>
        card.GetProperty("phones").EnumerateArray().Select(phone => phone.GetString()!).ToArray();

    private static (string Text, string Label, string? OtherLabel)[] Addresses(JsonElement card) =>
        card.GetProperty("addresses").EnumerateArray()
            .Select(address => (
                address.GetProperty("text").GetString()!,
                address.GetProperty("label").GetString()!,
                address.GetProperty("otherLabel").GetString()))
            .ToArray();

    private static (string Field, string Code)[] FieldErrors(JsonElement problem) =>
        problem.TryGetProperty("errors", out var errors)
            ? errors.EnumerateArray()
                .Select(error => (error.GetProperty("field").GetString()!, error.GetProperty("code").GetString()!))
                .ToArray()
            : [];
}