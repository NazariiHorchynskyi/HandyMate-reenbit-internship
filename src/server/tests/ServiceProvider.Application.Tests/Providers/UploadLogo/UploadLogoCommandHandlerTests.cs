using NSubstitute;

using ServiceProvider.Application.Providers;
using ServiceProvider.Application.Providers.UploadLogo;
using ServiceProvider.Domain.Providers;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Application.Tests.Providers.UploadLogo;

public sealed class UploadLogoCommandHandlerTests
{
    private static readonly DateTimeOffset UtcNow = new(2026, 11, 12, 12, 0, 0, TimeSpan.Zero);

    private readonly IProviderRepository _repository = Substitute.For<IProviderRepository>();
    private readonly FakeFileStorage _fileStorage = new();
    private readonly ListLogger<UploadLogoCommandHandler> _logger = new();
    private readonly UploadLogoCommandHandler _handler;

    public UploadLogoCommandHandlerTests() => _handler = new UploadLogoCommandHandler(_repository, _fileStorage, _logger);

    [Fact]
    public async Task A_valid_PNG_is_stored_with_its_own_content_type_and_the_profile_gets_the_link_and_the_next_version()
    {
        var provider = NewProvider();
        GivenSavable(provider);
        var png = LogoImages.PngOfLength(5000);

        var result = await UploadAsync(provider.Id, png);

        Assert.Equal(ProfileChangeStatus.Saved, result.Status);
        var blobName = Assert.Single(_fileStorage.BlobNames);
        Assert.Matches($"^logos/{provider.Id}/[0-9a-f]{{8}}-[0-9a-f]{{4}}-[0-9a-f]{{4}}-[0-9a-f]{{4}}-[0-9a-f]{{12}}\\.png$", blobName);
        var stored = _fileStorage.Find("logos", blobName["logos/".Length..])!;
        Assert.Equal("image/png", stored.ContentType);
        Assert.Equal(png, stored.Content);
        Assert.Equal(blobName["logos/".Length..], provider.LogoBlobName);
        Assert.Equal(1, result.Profile!.Version);
        Assert.Equal($"{FakeFileStorage.LinkPrefix}{blobName}?sig=fake", result.Profile.LogoUrl);
        Assert.Empty(_fileStorage.Deleted);
        await _repository.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task A_link_that_could_not_be_made_does_not_fail_a_saved_upload()
    {
        var provider = NewProvider();
        GivenSavable(provider);
        _fileStorage.ReadUrlUnavailable = true;

        var result = await UploadAsync(provider.Id, LogoImages.Png(10, 10));

        Assert.Equal(ProfileChangeStatus.Saved, result.Status);
        Assert.Null(result.Profile!.LogoUrl);
        Assert.Equal(1, result.Profile.Version);
        Assert.Single(_fileStorage.BlobNames);
        Assert.Empty(_fileStorage.Deleted);
    }

    [Fact]
    public async Task A_JPEG_is_stored_as_jpg_with_the_JPEG_content_type()
    {
        var provider = NewProvider();
        GivenSavable(provider);

        var result = await UploadAsync(provider.Id, LogoImages.Jpeg(800, 600));

        Assert.Equal(ProfileChangeStatus.Saved, result.Status);
        var blobName = Assert.Single(_fileStorage.BlobNames);
        Assert.EndsWith(".jpg", blobName, StringComparison.Ordinal);
        Assert.Equal("image/jpeg", _fileStorage.Find("logos", blobName["logos/".Length..])!.ContentType);
    }

    [Fact]
    public async Task A_file_of_exactly_2_MB_and_4096_px_is_accepted()
    {
        var provider = NewProvider();
        GivenSavable(provider);

        var result = await UploadAsync(provider.Id, LogoImages.PngOfLength(2 * 1024 * 1024, 4096, 4096));

        Assert.Equal(ProfileChangeStatus.Saved, result.Status);
        Assert.Single(_fileStorage.BlobNames);
    }

    [Fact]
    public async Task Replacing_a_logo_stores_a_new_blob_and_deletes_the_old_one_after_the_save()
    {
        var provider = NewProvider();
        provider.SetLogo($"{provider.Id}/old.png");
        GivenSavable(provider);
        await _fileStorage.UploadAsync("logos", provider.LogoBlobName!, new MemoryStream([1]), "image/png", CancellationToken.None);

        var result = await UploadAsync(provider.Id, LogoImages.Jpeg(100, 100));

        Assert.Equal(ProfileChangeStatus.Saved, result.Status);
        var current = Assert.Single(_fileStorage.BlobNames);
        Assert.EndsWith(".jpg", current, StringComparison.Ordinal);
        Assert.Equal([$"logos/{provider.Id}/old.png"], _fileStorage.Deleted);
        Assert.Equal(2, result.Profile!.Version);
        Assert.Equal(provider.LogoBlobName, current["logos/".Length..]);
    }

    [Fact]
    public async Task A_failed_delete_of_the_old_blob_is_only_logged_and_the_upload_still_succeeds()
    {
        var provider = NewProvider();
        provider.SetLogo($"{provider.Id}/old.png");
        GivenSavable(provider);
        _fileStorage.DeleteFailure = new InvalidOperationException("storage is down");

        var result = await UploadAsync(provider.Id, LogoImages.Png(10, 10));

        Assert.Equal(ProfileChangeStatus.Saved, result.Status);
        Assert.Contains($"{provider.Id}/old.png", _logger.Text, StringComparison.Ordinal);
        Assert.Contains("storage is down", _logger.Text, StringComparison.Ordinal);
    }

    [Theory]
    [MemberData(nameof(WrongTypes))]
    public async Task A_file_that_is_not_a_JPG_or_PNG_is_refused_with_logo_type_invalid_before_anything_is_loaded_or_stored(string name, byte[]? file)
    {
        var result = await _handler.HandleAsync(
            new UploadLogoCommand(Guid.NewGuid(), file is null ? null : new MemoryStream(file)),
            CancellationToken.None);

        Assert.True(result.Status == ProfileChangeStatus.Invalid, name);
        Assert.Equal([new ProfileError(ProfileErrorCodes.LogoTypeInvalid, "logo")], result.Errors);
        await AssertNothingLoadedOrStoredAsync();
    }

    public static TheoryData<string, byte[]?> WrongTypes() => new()
    {
        { "no file", null },
        { "empty file", [] },
        { "text renamed to .png", "not an image"u8.ToArray() },
        { "GIF", [.. "GIF89a"u8, 1, 0, 1, 0, 0x80, 0, 0] },
        { "WebP", [.. "RIFF"u8, 0x24, 0, 0, 0, .. "WEBPVP8 "u8, 0x18, 0, 0, 0] },
        { "HEIC", [0, 0, 0, 0x18, .. "ftypheic"u8, 0, 0, 0, 0] },
    };

    [Fact]
    public async Task A_file_over_2_MB_is_too_large()
    {
        var result = await UploadAsync(Guid.NewGuid(), LogoImages.PngOfLength((2 * 1024 * 1024) + 1));

        Assert.Equal(ProfileChangeStatus.Invalid, result.Status);
        Assert.Equal([new ProfileError(ProfileErrorCodes.LogoTooLarge, "logo")], result.Errors);
        await AssertNothingLoadedOrStoredAsync();
    }

    [Theory]
    [InlineData(4097, 100)]
    [InlineData(100, 4097)]
    [InlineData(65535, 65535)]
    public async Task An_image_over_4096_px_on_a_side_is_too_large(int width, int height)
    {
        var png = await UploadAsync(Guid.NewGuid(), LogoImages.Png(width, height));
        var jpeg = await UploadAsync(Guid.NewGuid(), LogoImages.Jpeg(width, height));

        Assert.Equal([new ProfileError(ProfileErrorCodes.LogoTooLarge, "logo")], png.Errors);
        Assert.Equal([new ProfileError(ProfileErrorCodes.LogoTooLarge, "logo")], jpeg.Errors);
        await AssertNothingLoadedOrStoredAsync();
    }

    [Fact]
    public async Task A_huge_file_of_another_type_is_a_wrong_type_not_too_large()
    {
        var file = new byte[(3 * 1024 * 1024) + 10];
        "GIF89a"u8.CopyTo(file);

        var result = await UploadAsync(Guid.NewGuid(), file);

        Assert.Equal([new ProfileError(ProfileErrorCodes.LogoTypeInvalid, "logo")], result.Errors);
    }

    [Fact]
    public async Task Only_the_first_bytes_over_the_limit_are_read_from_a_very_long_stream()
    {
        using var stream = new CountingStream(LogoImages.PngOfLength(10 * 1024 * 1024));

        var result = await _handler.HandleAsync(new UploadLogoCommand(Guid.NewGuid(), stream), CancellationToken.None);

        Assert.Equal(ProfileChangeStatus.Invalid, result.Status);
        Assert.Equal((2 * 1024 * 1024) + 1, stream.BytesRead);
    }

    [Fact]
    public async Task Missing_or_another_Providers_id_is_not_found_and_stores_nothing()
    {
        _repository.FindAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>()).Returns((Provider?)null);

        var result = await UploadAsync(Guid.NewGuid(), LogoImages.Png(10, 10));

        Assert.Equal(ProfileChangeStatus.NotFound, result.Status);
        Assert.Empty(_fileStorage.BlobNames);
        await _repository.DidNotReceive().SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task A_save_conflict_returns_changed_elsewhere_deletes_the_new_blob_and_keeps_the_old_one()
    {
        var provider = NewProvider();
        provider.SetLogo($"{provider.Id}/old.png");
        _repository.FindAsync(provider.Id, Arg.Any<CancellationToken>()).Returns(provider);
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(false);
        await _fileStorage.UploadAsync("logos", provider.LogoBlobName!, new MemoryStream([1]), "image/png", CancellationToken.None);

        var result = await UploadAsync(provider.Id, LogoImages.Png(10, 10));

        Assert.Equal(ProfileChangeStatus.ChangedElsewhere, result.Status);
        Assert.Equal([$"logos/{provider.Id}/old.png"], _fileStorage.BlobNames);
        var deleted = Assert.Single(_fileStorage.Deleted);
        Assert.StartsWith($"logos/{provider.Id}/", deleted, StringComparison.Ordinal);
        Assert.NotEqual($"logos/{provider.Id}/old.png", deleted);
    }

    [Fact]
    public async Task A_failed_clean_up_after_a_conflict_is_logged_and_the_answer_is_still_changed_elsewhere()
    {
        var provider = NewProvider();
        _repository.FindAsync(provider.Id, Arg.Any<CancellationToken>()).Returns(provider);
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(false);
        _fileStorage.DeleteFailure = new InvalidOperationException("storage is down");

        var result = await UploadAsync(provider.Id, LogoImages.Png(10, 10));

        Assert.Equal(ProfileChangeStatus.ChangedElsewhere, result.Status);
        Assert.Contains("storage is down", _logger.Text, StringComparison.Ordinal);
    }

    [Fact]
    public async Task A_save_that_throws_keeps_the_new_blob_because_it_may_have_committed_and_the_exception_goes_on()
    {
        var provider = NewProvider();
        _repository.FindAsync(provider.Id, Arg.Any<CancellationToken>()).Returns(provider);
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns<bool>(_ => throw new InvalidOperationException("database is down"));

        await Assert.ThrowsAsync<InvalidOperationException>(() => UploadAsync(provider.Id, LogoImages.Png(10, 10)));

        // A blob nothing points to is harmless; a row that points to a deleted blob is a broken logo.
        Assert.Single(_fileStorage.BlobNames);
        Assert.Empty(_fileStorage.Deleted);
    }

    [Theory]
    [MemberData(nameof(CancelledDeletes))]
    public async Task A_delete_that_times_out_or_is_cancelled_is_only_logged_and_the_upload_still_succeeds(Exception failure)
    {
        var provider = NewProvider();
        provider.SetLogo($"{provider.Id}/old.png");
        GivenSavable(provider);
        _fileStorage.DeleteFailure = failure;

        var result = await UploadAsync(provider.Id, LogoImages.Png(10, 10));

        Assert.Equal(ProfileChangeStatus.Saved, result.Status);
        Assert.Contains($"{provider.Id}/old.png", _logger.Text, StringComparison.Ordinal);
    }

    public static TheoryData<Exception> CancelledDeletes() => new()
    {
        new OperationCanceledException("cancelled"),
        new TaskCanceledException("timed out"),
    };

    [Fact]
    public async Task The_clean_up_delete_gets_its_own_time_limit_and_not_the_cancellation_of_the_request()
    {
        var provider = NewProvider();
        provider.SetLogo($"{provider.Id}/old.png");
        GivenSavable(provider);
        var storage = Substitute.For<IFileStorage>();
        storage.GetReadUrlAsync(default!, default!, default).ReturnsForAnyArgs((string?)null);
        var handler = new UploadLogoCommandHandler(_repository, storage, _logger);
        using var request = new CancellationTokenSource();

        await handler.HandleAsync(new UploadLogoCommand(provider.Id, new MemoryStream(LogoImages.Png(10, 10))), request.Token);

        await storage.Received(1).DeleteAsync(
            "logos",
            $"{provider.Id}/old.png",
            Arg.Is<CancellationToken>(token => token != request.Token && token.CanBeCanceled));
    }

    [Fact]
    public async Task A_storage_failure_is_not_caught_and_the_profile_is_not_saved()
    {
        var provider = NewProvider();
        _repository.FindAsync(provider.Id, Arg.Any<CancellationToken>()).Returns(provider);
        _fileStorage.UploadFailure = new InvalidOperationException("storage is down");

        await Assert.ThrowsAsync<InvalidOperationException>(() => UploadAsync(provider.Id, LogoImages.Png(10, 10)));

        Assert.Null(provider.LogoBlobName);
        Assert.Equal(0, provider.Version);
        await _repository.DidNotReceive().SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task Every_upload_goes_to_its_own_blob_name()
    {
        var provider = NewProvider();
        GivenSavable(provider);

        await UploadAsync(provider.Id, LogoImages.Png(10, 10));
        var first = provider.LogoBlobName;
        await UploadAsync(provider.Id, LogoImages.Png(10, 10));

        Assert.NotEqual(first, provider.LogoBlobName);
        Assert.Single(_fileStorage.BlobNames);
    }

    private Task<UploadLogoResult> UploadAsync(Guid providerId, byte[] file) =>
        _handler.HandleAsync(new UploadLogoCommand(providerId, new MemoryStream(file)), CancellationToken.None);

    private void GivenSavable(Provider provider)
    {
        _repository.FindAsync(provider.Id, Arg.Any<CancellationToken>()).Returns(provider);
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(true);
    }

    private async Task AssertNothingLoadedOrStoredAsync()
    {
        await _repository.DidNotReceiveWithAnyArgs().FindAsync(default, default);
        await _repository.DidNotReceive().SaveChangesAsync(Arg.Any<CancellationToken>());
        Assert.Empty(_fileStorage.BlobNames);
        Assert.Empty(_fileStorage.Deleted);
    }

    private static Provider NewProvider() => Provider.Create(Guid.NewGuid(), UtcNow, "America/Chicago");

    /// <summary>A stream that counts the bytes read from it, to check that a long upload is not read to the end.</summary>
    private sealed class CountingStream(byte[] content) : MemoryStream(content)
    {
        public long BytesRead { get; private set; }

        public override async ValueTask<int> ReadAsync(Memory<byte> buffer, CancellationToken cancellationToken = default)
        {
            var read = await base.ReadAsync(buffer, cancellationToken);
            BytesRead += read;
            return read;
        }
    }
}