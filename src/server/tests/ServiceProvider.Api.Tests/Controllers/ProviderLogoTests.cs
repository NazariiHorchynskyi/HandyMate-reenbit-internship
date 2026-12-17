using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;

using Microsoft.AspNetCore.Http.Metadata;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.IdentityModel.JsonWebTokens;

using ServiceProvider.Api.Errors;
using ServiceProvider.Api.Tests.TestSupport;
using ServiceProvider.Application.Auth;
using ServiceProvider.Infrastructure.Auth;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Api.Tests.Controllers;

/// <summary>
/// <c>PUT</c> and <c>DELETE /api/providers/{id}/logo</c> and <c>logoUrl</c> in every profile answer (Story 1.7). The file
/// storage is an in-memory <see cref="FakeFileStorage"/>; the database tests run on the test SQL Server container
/// (<see cref="SqlServerTestDatabase"/>).
/// </summary>
public sealed class ProviderLogoTests
{
    private const string SignUpUrl = "/api/auth/sign-up";
    private const string Password = "Password1";
    private const int MaxBytes = 1 * 1024 * 1024;

    private static readonly string[] EditPhones = ["555-999-8888"];

    [Fact]
    public async Task Uploading_a_PNG_stores_one_blob_and_returns_the_profile_with_the_link_and_the_next_version()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        var png = Png(64, 64, length: 3000);

        using var response = await PutLogoAsync(client, provider, png);

        var body = await AssertProfileAsync(response);
        Assert.Equal(1, body.GetProperty("version").GetInt32());
        Assert.Equal(provider.Email, body.GetProperty("email").GetString());
        var blobName = Assert.Single(factory.FileStorage.BlobNames);
        Assert.Matches($"^logos/{provider.Id}/[0-9a-f-]{{36}}\\.png$", blobName);
        Assert.Equal($"{FakeFileStorage.LinkPrefix}{blobName}?sig=fake", body.GetProperty("logoUrl").GetString());
        var stored = factory.FileStorage.Find("logos", blobName["logos/".Length..])!;
        Assert.Equal("image/png", stored.ContentType);
        Assert.Equal(png, stored.Content);
    }

    [Fact]
    public async Task The_read_endpoint_returns_the_same_link_and_the_version()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        using var upload = await PutLogoAsync(client, provider, Png(10, 10));
        var uploaded = await AssertProfileAsync(upload);

        using var read = await GetProviderAsync(client, provider, provider.Id);

        var body = await AssertProfileAsync(read);
        Assert.Equal(uploaded.GetRawText(), body.GetRawText());
        Assert.False(string.IsNullOrEmpty(body.GetProperty("logoUrl").GetString()));
    }

    [Fact]
    public async Task The_type_comes_from_the_file_and_not_from_the_Content_Type_the_client_sent()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);

        using var jpegAsText = await PutLogoAsync(client, provider, Jpeg(100, 100), contentType: "text/plain", fileName: "logo.txt");
        await AssertProfileAsync(jpegAsText);

        var blobName = Assert.Single(factory.FileStorage.BlobNames);
        Assert.EndsWith(".jpg", blobName, StringComparison.Ordinal);
        Assert.Equal("image/jpeg", factory.FileStorage.Find("logos", blobName["logos/".Length..])!.ContentType);
    }

    [Fact]
    public async Task Replacing_the_logo_leaves_only_the_new_blob_and_raises_the_version_again()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        using (var first = await PutLogoAsync(client, provider, Png(10, 10)))
        {
            await AssertProfileAsync(first);
        }

        var oldBlob = Assert.Single(factory.FileStorage.BlobNames);

        using var response = await PutLogoAsync(client, provider, Jpeg(10, 10));

        var body = await AssertProfileAsync(response);
        Assert.Equal(2, body.GetProperty("version").GetInt32());
        var current = Assert.Single(factory.FileStorage.BlobNames);
        Assert.NotEqual(oldBlob, current);
        Assert.EndsWith(".jpg", current, StringComparison.Ordinal);
        Assert.Equal([oldBlob], factory.FileStorage.Deleted);
    }

    [Fact]
    public async Task A_failed_delete_of_the_old_blob_does_not_fail_the_replacement()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        using (var first = await PutLogoAsync(client, provider, Png(10, 10)))
        {
            await AssertProfileAsync(first);
        }

        factory.FileStorage.DeleteFailure = new InvalidOperationException("storage is down");

        using var response = await PutLogoAsync(client, provider, Png(20, 20));

        Assert.Equal(2, (await AssertProfileAsync(response)).GetProperty("version").GetInt32());
    }

    [Fact]
    public async Task A_file_of_exactly_1_MB_and_4096_px_is_accepted()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);

        using var response = await PutLogoAsync(client, provider, Png(4096, 4096, length: MaxBytes));

        await AssertProfileAsync(response);
        Assert.Single(factory.FileStorage.BlobNames);
    }

    [Theory]
    [MemberData(nameof(WrongTypes))]
    public async Task A_file_that_is_not_a_JPG_or_PNG_returns_logo_type_invalid_and_stores_nothing(string name, byte[]? file)
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);

        // Sent as image/png, as a client that lies about it would.
        using var response = file is null
            ? await PutFormWithoutFileAsync(client, provider)
            : await PutLogoAsync(client, provider, file, contentType: "image/png", fileName: "logo.png");

        Assert.True(response.StatusCode == HttpStatusCode.BadRequest, name);
        Assert.Equal([("logo", ErrorCodes.LogoTypeInvalid)], await AssertValidationFailedAsync(response));
        Assert.Empty(factory.FileStorage.BlobNames);
        using var read = await GetProviderAsync(client, provider, provider.Id);
        var profile = await AssertProfileAsync(read);
        Assert.Equal(0, profile.GetProperty("version").GetInt32());
        Assert.Equal(JsonValueKind.Null, profile.GetProperty("logoUrl").ValueKind);
    }

    public static TheoryData<string, byte[]?> WrongTypes() => new()
    {
        { "GIF", [.. "GIF89a"u8, 1, 0, 1, 0, 0x80, 0, 0, 0, 0, 0] },
        { "WebP", [.. "RIFF"u8, 0x24, 0, 0, 0, .. "WEBPVP8 "u8, 0x18, 0, 0, 0, 0, 0, 0, 0] },
        { "HEIC", [0, 0, 0, 0x18, .. "ftypheic"u8, 0, 0, 0, 0] },
        { "text renamed to .png", "this is not an image"u8.ToArray() },
        { "empty file", [] },
        { "no file part", null },
    };

    [Fact]
    public async Task A_request_that_is_not_multipart_stores_nothing()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        using var request = new HttpRequestMessage(HttpMethod.Put, $"/api/providers/{provider.Id}/logo")
        {
            Content = new ByteArrayContent(Png(10, 10)),
        };
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", provider.AccessToken);

        using var response = await client.SendAsync(request);

        Assert.False(response.IsSuccessStatusCode);
        Assert.Empty(factory.FileStorage.BlobNames);
    }

    [Fact]
    public async Task A_file_of_1_MB_plus_1_byte_returns_logo_too_large_and_stores_nothing()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);

        using var response = await PutLogoAsync(client, provider, Png(10, 10, length: MaxBytes + 1));

        Assert.Equal([("logo", ErrorCodes.LogoTooLarge)], await AssertValidationFailedAsync(response));
        Assert.Empty(factory.FileStorage.BlobNames);
    }

    [Fact]
    public async Task A_clearly_oversize_body_returns_logo_too_large_and_stores_nothing()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);

        using var response = await PutLogoAsync(client, provider, Png(10, 10, length: 3 * 1024 * 1024));

        Assert.Equal([("logo", ErrorCodes.LogoTooLarge)], await AssertValidationFailedAsync(response));
        Assert.Empty(factory.FileStorage.BlobNames);
    }

    [Fact]
    public void The_upload_endpoint_has_a_request_size_limit_just_above_1_MB()
    {
        // The test server does not enforce the limit (Kestrel does), so the limit is checked as endpoint metadata; the answer to
        // a body over it is covered by InvalidModelStateResponseTests.
        using var factory = new ApiFactory();
        var endpoint = factory.Services.GetRequiredService<EndpointDataSource>().Endpoints
            .OfType<RouteEndpoint>()
            .Single(candidate => candidate.RoutePattern.RawText == "api/providers/{id:guid}/logo"
                && candidate.Metadata.GetMetadata<HttpMethodMetadata>()!.HttpMethods.Contains("PUT"));

        var limit = endpoint.Metadata.GetMetadata<IRequestSizeLimitMetadata>()!.MaxRequestBodySize;

        Assert.InRange(limit!.Value, MaxBytes + 1, MaxBytes + (128 * 1024));
    }

    [Theory]
    [InlineData(4097, 100)]
    [InlineData(100, 4097)]
    public async Task An_image_over_4096_px_on_a_side_returns_logo_too_large_and_stores_nothing(int width, int height)
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);

        using var png = await PutLogoAsync(client, provider, Png(width, height));
        using var jpeg = await PutLogoAsync(client, provider, Jpeg(width, height));

        Assert.Equal([("logo", ErrorCodes.LogoTooLarge)], await AssertValidationFailedAsync(png));
        Assert.Equal([("logo", ErrorCodes.LogoTooLarge)], await AssertValidationFailedAsync(jpeg));
        Assert.Empty(factory.FileStorage.BlobNames);
    }

    [Fact]
    public async Task Another_Providers_id_and_a_missing_id_return_the_same_404_and_store_nothing_and_change_nothing()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var providerA = await SignUpAsync(client);
        var providerB = await SignUpAsync(client);
        using (var own = await PutLogoAsync(client, providerB, Png(10, 10)))
        {
            await AssertProfileAsync(own);
        }

        var blobsBefore = factory.FileStorage.BlobNames;

        using var foreignPut = await PutLogoAsync(client, providerA with { Id = providerB.Id }, Png(20, 20));
        using var missingPut = await PutLogoAsync(client, providerA with { Id = Guid.NewGuid() }, Png(20, 20));
        using var foreignDelete = await DeleteLogoAsync(client, providerA, providerB.Id);
        using var missingDelete = await DeleteLogoAsync(client, providerA, Guid.NewGuid());

        var missingBody = await AssertNotFoundProblemAsync(missingPut);
        Assert.Equal(missingBody, await AssertNotFoundProblemAsync(foreignPut));
        Assert.Equal(missingBody, await AssertNotFoundProblemAsync(foreignDelete));
        Assert.Equal(missingBody, await AssertNotFoundProblemAsync(missingDelete));
        Assert.Equal(blobsBefore, factory.FileStorage.BlobNames);
        Assert.Empty(factory.FileStorage.Deleted);

        // B still has its logo and its version; A sees no logo of its own and none of B's.
        using var readB = await GetProviderAsync(client, providerB, providerB.Id);
        var bodyB = await AssertProfileAsync(readB);
        Assert.Equal(1, bodyB.GetProperty("version").GetInt32());
        Assert.NotEqual(JsonValueKind.Null, bodyB.GetProperty("logoUrl").ValueKind);
        using var readA = await GetProviderAsync(client, providerA, providerA.Id);
        var bodyA = await AssertProfileAsync(readA);
        Assert.Equal(0, bodyA.GetProperty("version").GetInt32());
        Assert.Equal(JsonValueKind.Null, bodyA.GetProperty("logoUrl").ValueKind);
        using var foreignRead = await GetProviderAsync(client, providerA, providerB.Id);
        await AssertNotFoundProblemAsync(foreignRead);
    }

    [Fact]
    public async Task Another_Providers_id_with_a_bad_file_is_a_validation_error_not_a_404()
    {
        // As for the profile edit: the answer to bad input does not depend on whether the id exists.
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var providerA = await SignUpAsync(client);

        using var response = await PutLogoAsync(client, providerA with { Id = Guid.NewGuid() }, "not an image"u8.ToArray());

        Assert.Equal([("logo", ErrorCodes.LogoTypeInvalid)], await AssertValidationFailedAsync(response));
    }

    [Fact]
    public async Task A_save_that_collides_with_another_save_returns_409_and_deletes_the_new_blob()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);

        // Another device saves the profile after the logo request loaded it and before it saves.
        factory.FileStorage.AfterUpload = async () =>
        {
            factory.FileStorage.AfterUpload = null;
            using var edit = await PutProfileAsync(client, provider, version: 0);
            Assert.Equal(HttpStatusCode.OK, edit.StatusCode);
        };

        using var response = await PutLogoAsync(client, provider, Png(10, 10));

        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
        Assert.Equal(ApiProblems.ContentType, response.Content.Headers.ContentType?.MediaType);
        Assert.True(response.Headers.CacheControl?.NoStore);
        using var problem = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.Equal(ErrorCodes.ChangedElsewhere, problem.RootElement.GetProperty("code").GetString());
        Assert.Empty(factory.FileStorage.BlobNames);
        Assert.Single(factory.FileStorage.Deleted);

        using var read = await GetProviderAsync(client, provider, provider.Id);
        var profile = await AssertProfileAsync(read);
        Assert.Equal(1, profile.GetProperty("version").GetInt32());
        Assert.Equal(JsonValueKind.Null, profile.GetProperty("logoUrl").ValueKind);
    }

    [Fact]
    public async Task A_storage_failure_returns_500_server_unexpected_and_leaves_the_profile_unchanged()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        factory.FileStorage.UploadFailure = new InvalidOperationException("storage is down");

        using var response = await PutLogoAsync(client, provider, Png(10, 10));

        Assert.Equal(HttpStatusCode.InternalServerError, response.StatusCode);
        using var problem = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.Equal(ErrorCodes.Unexpected, problem.RootElement.GetProperty("code").GetString());
        Assert.DoesNotContain("storage is down", await response.Content.ReadAsStringAsync(), StringComparison.Ordinal);
        factory.FileStorage.UploadFailure = null;
        using var read = await GetProviderAsync(client, provider, provider.Id);
        var profile = await AssertProfileAsync(read);
        Assert.Equal(0, profile.GetProperty("version").GetInt32());
        Assert.Equal(JsonValueKind.Null, profile.GetProperty("logoUrl").ValueKind);
    }

    [Fact]
    public async Task When_the_link_cannot_be_signed_the_profile_and_the_upload_still_answer_200_with_a_null_link()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        using (var first = await PutLogoAsync(client, provider, Png(10, 10)))
        {
            await AssertProfileAsync(first);
        }

        factory.FileStorage.ReadUrlUnavailable = true;

        using var read = await GetProviderAsync(client, provider, provider.Id);
        var readBody = await AssertProfileAsync(read);
        Assert.Equal(JsonValueKind.Null, readBody.GetProperty("logoUrl").ValueKind);
        Assert.Equal(1, readBody.GetProperty("version").GetInt32());

        // The data is saved even though the link is missing: the answer carries the new version.
        using var replace = await PutLogoAsync(client, provider, Jpeg(10, 10));
        var replaced = await AssertProfileAsync(replace);
        Assert.Equal(JsonValueKind.Null, replaced.GetProperty("logoUrl").ValueKind);
        Assert.Equal(2, replaced.GetProperty("version").GetInt32());
        Assert.Single(factory.FileStorage.BlobNames);

        // The link comes back with the storage.
        factory.FileStorage.ReadUrlUnavailable = false;
        using var again = await GetProviderAsync(client, provider, provider.Id);
        Assert.NotEqual(JsonValueKind.Null, (await AssertProfileAsync(again)).GetProperty("logoUrl").ValueKind);
    }

    [Fact]
    public async Task Removing_the_logo_returns_the_profile_without_a_link_raises_the_version_and_deletes_the_blob()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);
        using (var upload = await PutLogoAsync(client, provider, Png(10, 10)))
        {
            await AssertProfileAsync(upload);
        }

        var blobName = Assert.Single(factory.FileStorage.BlobNames);

        using var response = await DeleteLogoAsync(client, provider, provider.Id);

        var body = await AssertProfileAsync(response);
        Assert.Equal(JsonValueKind.Null, body.GetProperty("logoUrl").ValueKind);
        Assert.Equal(provider.Email, body.GetProperty("email").GetString());
        Assert.Equal(2, body.GetProperty("version").GetInt32());
        Assert.Empty(factory.FileStorage.BlobNames);
        Assert.Equal([blobName], factory.FileStorage.Deleted);
        using var read = await GetProviderAsync(client, provider, provider.Id);
        Assert.Equal(body.GetRawText(), (await AssertProfileAsync(read)).GetRawText());
    }

    [Fact]
    public async Task Removing_a_logo_that_is_not_there_is_a_200_with_the_version_unchanged()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);

        using var response = await DeleteLogoAsync(client, provider, provider.Id);

        var body = await AssertProfileAsync(response);
        Assert.Equal(0, body.GetProperty("version").GetInt32());
        Assert.Equal(JsonValueKind.Null, body.GetProperty("logoUrl").ValueKind);
        Assert.Empty(factory.FileStorage.Deleted);
    }

    [Fact]
    public async Task Upload_then_remove_then_upload_again_leaves_only_the_current_blob()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);

        using (await PutLogoAsync(client, provider, Png(10, 10)))
        {
        }

        using (await PutLogoAsync(client, provider, Jpeg(10, 10)))
        {
        }

        using (await DeleteLogoAsync(client, provider, provider.Id))
        {
        }

        using var last = await PutLogoAsync(client, provider, Png(30, 30));

        var body = await AssertProfileAsync(last);
        Assert.Equal(4, body.GetProperty("version").GetInt32());
        Assert.Single(factory.FileStorage.BlobNames);
        Assert.Equal(2, factory.FileStorage.Deleted.Count);
    }

    [Fact]
    public async Task The_link_is_in_the_onboarding_and_the_profile_edit_answers_and_null_without_a_logo()
    {
        using var factory = await DatabaseFactoryAsync();
        using var client = factory.CreateClient();
        var provider = await SignUpAsync(client);

        using var onboarding = await PostOnboardingAsync(client, provider);
        var withoutLogo = await AssertProfileAsync(onboarding);
        Assert.Equal(JsonValueKind.Null, withoutLogo.GetProperty("logoUrl").ValueKind);

        using (var upload = await PutLogoAsync(client, provider, Png(10, 10)))
        {
            await AssertProfileAsync(upload);
        }

        using var edit = await PutProfileAsync(client, provider, version: 2);
        var edited = await AssertProfileAsync(edit);
        Assert.StartsWith($"{FakeFileStorage.LinkPrefix}logos/{provider.Id}/", edited.GetProperty("logoUrl").GetString(), StringComparison.Ordinal);
        Assert.Equal("Ace Cleaning", edited.GetProperty("businessName").GetString());
        Assert.Equal(3, edited.GetProperty("version").GetInt32());

        using var again = await PostOnboardingAsync(client, provider);
        Assert.StartsWith($"{FakeFileStorage.LinkPrefix}logos/{provider.Id}/", (await AssertProfileAsync(again)).GetProperty("logoUrl").GetString(), StringComparison.Ordinal);
    }

    [Theory]
    [InlineData("PUT")]
    [InlineData("DELETE")]
    public async Task No_token_returns_401(string method)
    {
        using var factory = new ApiFactory();
        using var client = factory.CreateClient();
        using var request = new HttpRequestMessage(new HttpMethod(method), $"/api/providers/{Guid.NewGuid()}/logo");
        if (method == "PUT")
        {
            request.Content = Form(Png(10, 10), "image/png", "logo.png");
        }

        using var response = await client.SendAsync(request);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        using var problem = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.Equal(ErrorCodes.Unauthorized, problem.RootElement.GetProperty("code").GetString());
        Assert.Empty(factory.FileStorage.BlobNames);
    }

    [Fact]
    public async Task Uploads_are_rate_limited_per_IP_and_removing_a_logo_is_not()
    {
        using var factory = new ApiFactory(settings: new Dictionary<string, string?>
        {
            ["RateLimiting:LogoUpload:PermitLimit"] = "2",
            ["RateLimiting:LogoUpload:Window"] = "00:15:00",
        });
        using var client = factory.CreateClient();
        var token = factory.Services.GetRequiredService<ITokenService>().IssueAccessToken(Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid()).Token;
        var provider = new SignedUpProvider(Guid.NewGuid(), token);

        // An empty file is refused before the database is touched, but it still counts.
        using var first = await PutLogoAsync(client, provider, []);
        using var second = await PutLogoAsync(client, provider, []);
        using var third = await PutLogoAsync(client, provider, []);

        Assert.Equal(HttpStatusCode.BadRequest, first.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, second.StatusCode);
        Assert.Equal(HttpStatusCode.TooManyRequests, third.StatusCode);
        using var problem = JsonDocument.Parse(await third.Content.ReadAsStringAsync());
        Assert.Equal(ErrorCodes.RateLimitExceeded, problem.RootElement.GetProperty("code").GetString());
        Assert.NotNull(third.Headers.RetryAfter);

        // Another endpoint is not counted in the same window: it reaches the handler (and the unreachable database).
        using var delete = await DeleteLogoAsync(client, provider, provider.Id);
        Assert.NotEqual(HttpStatusCode.TooManyRequests, delete.StatusCode);
    }

    private static byte[] Png(int width, int height, int length = 0)
    {
        using var stream = new MemoryStream();
        stream.Write([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0, 0, 0, 13, .. "IHDR"u8]);
        stream.Write([(byte)(width >> 24), (byte)(width >> 16), (byte)(width >> 8), (byte)width]);
        stream.Write([(byte)(height >> 24), (byte)(height >> 16), (byte)(height >> 8), (byte)height]);
        stream.Write([8, 6, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, .. "IEND"u8, 0xAE, 0x42, 0x60, 0x82]);
        var header = stream.ToArray();
        var file = new byte[Math.Max(length, header.Length)];
        header.CopyTo(file, 0);
        return file;
    }

    private static byte[] Jpeg(int width, int height) =>
    [
        0xFF, 0xD8,
        0xFF, 0xE0, 0x00, 0x10, .. "JFIF"u8, 0x00, 0x01, 0x01, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00,
        0xFF, 0xC0, 0x00, 0x0B, 0x08, (byte)(height >> 8), (byte)height, (byte)(width >> 8), (byte)width, 0x01, 0x01, 0x11, 0x00,
        0xFF, 0xD9,
    ];

    private static MultipartFormDataContent Form(byte[] file, string contentType, string fileName)
    {
        var part = new ByteArrayContent(file);
        part.Headers.ContentType = new MediaTypeHeaderValue(contentType);
        return new MultipartFormDataContent { { part, "logo", fileName } };
    }

    private static async Task<HttpResponseMessage> PutLogoAsync(
        HttpClient client,
        SignedUpProvider provider,
        byte[] file,
        string contentType = "image/png",
        string fileName = "logo.png")
    {
        using var request = new HttpRequestMessage(HttpMethod.Put, $"/api/providers/{provider.Id}/logo")
        {
            Content = Form(file, contentType, fileName),
        };
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", provider.AccessToken);
        return await client.SendAsync(request);
    }

    /// <summary>A multipart form that has another field but no <c>logo</c> part.</summary>
    private static async Task<HttpResponseMessage> PutFormWithoutFileAsync(HttpClient client, SignedUpProvider provider)
    {
        using var request = new HttpRequestMessage(HttpMethod.Put, $"/api/providers/{provider.Id}/logo")
        {
            Content = new MultipartFormDataContent { { new StringContent("hello"), "note" } },
        };
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", provider.AccessToken);
        return await client.SendAsync(request);
    }

    private static async Task<HttpResponseMessage> DeleteLogoAsync(HttpClient client, SignedUpProvider provider, Guid providerId)
    {
        using var request = new HttpRequestMessage(HttpMethod.Delete, $"/api/providers/{providerId}/logo");
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", provider.AccessToken);
        return await client.SendAsync(request);
    }

    private static async Task<HttpResponseMessage> GetProviderAsync(HttpClient client, SignedUpProvider provider, Guid providerId)
    {
        using var request = new HttpRequestMessage(HttpMethod.Get, $"/api/providers/{providerId}");
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", provider.AccessToken);
        return await client.SendAsync(request);
    }

    private static async Task<HttpResponseMessage> PostOnboardingAsync(HttpClient client, SignedUpProvider provider)
    {
        using var request = new HttpRequestMessage(HttpMethod.Post, $"/api/providers/{provider.Id}/onboarding")
        {
            Content = JsonContent.Create(new { businessName = "Ace", phone = "(555) 234-5678" }),
        };
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", provider.AccessToken);
        return await client.SendAsync(request);
    }

    private static async Task<HttpResponseMessage> PutProfileAsync(HttpClient client, SignedUpProvider provider, int version)
    {
        using var request = new HttpRequestMessage(HttpMethod.Put, $"/api/providers/{provider.Id}")
        {
            Content = JsonContent.Create(new
            {
                businessName = "Ace Cleaning",
                phones = EditPhones,
                address = (string?)null,
                version,
            }),
        };
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", provider.AccessToken);
        return await client.SendAsync(request);
    }

    /// <summary>Checks a 200 profile answer with <c>no-store</c> and returns its body.</summary>
    private static async Task<JsonElement> AssertProfileAsync(HttpResponseMessage response)
    {
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.True(response.Headers.CacheControl?.NoStore);
        using var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.True(json.RootElement.TryGetProperty("logoUrl", out _), "logoUrl is in every profile answer");
        return json.RootElement.Clone();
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

    private static async Task<ApiFactory> DatabaseFactoryAsync() =>
        new(connectionString: await SqlServerTestDatabase.GetConnectionStringAsync());

    /// <summary>Signs a new Provider up through the API; the Provider id is read from its access token.</summary>
    private static async Task<SignedUpProvider> SignUpAsync(HttpClient client)
    {
        var email = $"logo.{Guid.NewGuid():N}@example.com";
        using var response = await client.PostAsJsonAsync(SignUpUrl, new { email, password = Password, timeZoneId = "America/Chicago" });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);

        var tokens = (await response.Content.ReadFromJsonAsync<Tokens>())!;
        var providerId = Guid.Parse(new JsonWebToken(tokens.AccessToken).GetClaim(JwtTokenService.ProviderIdClaim).Value);
        return new SignedUpProvider(providerId, tokens.AccessToken, email);
    }

    private sealed record SignedUpProvider(Guid Id, string AccessToken, string? Email = null);

    private sealed record Tokens(string AccessToken, string RefreshToken);
}