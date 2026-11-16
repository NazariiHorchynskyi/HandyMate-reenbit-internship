using Microsoft.Extensions.Logging;

using ServiceProvider.Application.Providers.GetProvider;

namespace ServiceProvider.Application.Providers.UploadLogo;

/// <summary>
/// Saves the Company logo (Story 1.7): checks the file, stores it as a new blob, points the Provider at it and deletes
/// the previous blob. A logo change raises the profile version but takes no version from the client: the last upload
/// wins, and a save that collides with another save of the same profile is refused (Design Note 1.7-T3).
/// </summary>
public sealed partial class UploadLogoCommandHandler(
    IProviderRepository repository,
    IFileStorage fileStorage,
    ILogger<UploadLogoCommandHandler> logger)
{
    public const string LogoField = "logo";

    /// <summary>The event name is the key for alerts and metrics; do not rename it.</summary>
    public const string BlobDeleteFailedEventName = "LogoBlobDeleteFailed";

    public async Task<UploadLogoResult> HandleAsync(UploadLogoCommand command, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(command);

        // Before loading: the answer to a bad file does not depend on whether the id exists, and nothing is stored.
        var file = await ReadAsync(command.Content, cancellationToken);
        var error = Validate(file);
        if (error is not null)
        {
            return UploadLogoResult.Invalid([new ProfileError(error, LogoField)]);
        }

        var header = file.Header!;
        var provider = await repository.FindAsync(command.ProviderId, cancellationToken);
        if (provider is null)
        {
            return UploadLogoResult.NotFound();
        }

        var previousBlobName = provider.LogoBlobName;
        var blobName = $"{provider.Id}/{Guid.NewGuid()}.{header.Extension}";

        // A failure here (the storage is down) is not caught: the answer is a 500 and the profile is unchanged.
        using (var content = new MemoryStream(file.Bytes, writable: false))
        {
            await fileStorage.UploadAsync(IFileStorage.LogosContainer, blobName, content, header.ContentType, cancellationToken);
        }

        provider.SetLogo(blobName);

        // A save that throws (a time-out, a dropped connection) may still have committed, so the new blob is kept: a blob
        // nothing points to is harmless, a row that points to a deleted blob is a broken logo. The exception goes on.
        if (!await repository.SaveChangesAsync(cancellationToken))
        {
            // Not saved for certain: the new blob is not referenced by anything, remove it.
            await TryDeleteAsync(blobName);
            return UploadLogoResult.ChangedElsewhere();
        }

        if (previousBlobName is not null)
        {
            await TryDeleteAsync(previousBlobName);
        }

        return UploadLogoResult.Saved(await ProviderProfile.FromAsync(provider, fileStorage, cancellationToken));
    }

    // Reads at most one byte more than the limit: enough to see that the file is too big, and a file of any size cannot fill the memory.
    private static async Task<UploadedFile> ReadAsync(Stream? content, CancellationToken cancellationToken)
    {
        if (content is null)
        {
            return new UploadedFile([], null, TooLarge: false);
        }

        using var buffer = new MemoryStream();
        var chunk = new byte[16 * 1024];
        while (buffer.Length <= LogoRules.MaxBytes)
        {
            var wanted = (int)Math.Min(chunk.Length, LogoRules.MaxBytes + 1L - buffer.Length);
            var read = await content.ReadAsync(chunk.AsMemory(0, wanted), cancellationToken);
            if (read == 0)
            {
                break;
            }

            buffer.Write(chunk, 0, read);
        }

        var bytes = buffer.ToArray();
        return new UploadedFile(bytes, ImageHeaderInspector.Inspect(bytes), bytes.Length > LogoRules.MaxBytes);
    }

    // The type first: a GIF that is also too big is a wrong type. Both limits are rules of the logo, so one code.
    private static string? Validate(UploadedFile file)
    {
        if (file.Header is not { } header)
        {
            return ProfileErrorCodes.LogoTypeInvalid;
        }

        return file.TooLarge || header.Width > LogoRules.MaxSide || header.Height > LogoRules.MaxSide
            ? ProfileErrorCodes.LogoTooLarge
            : null;
    }

    // Best effort: a blob that stays behind is a few kilobytes, and the profile is already right. Not tied to the request: the
    // clean-up should still run when the client gave up. It has its own time limit, so a storage that hangs cannot hold the
    // request for the SDK's retry window, and every failure (a time-out included) is only logged: the save is already done.
    private async Task TryDeleteAsync(string blobName)
    {
        try
        {
            using var timeout = new CancellationTokenSource(LogoRules.BlobDeleteTimeout);
            await fileStorage.DeleteAsync(IFileStorage.LogosContainer, blobName, timeout.Token);
        }
        catch (Exception exception)
        {
            LogBlobDeleteFailed(logger, exception, blobName);
        }
    }

    [LoggerMessage(
        EventId = 2101,
        EventName = BlobDeleteFailedEventName,
        Level = LogLevel.Warning,
        Message = "A logo blob could not be deleted and stays in storage: {BlobName}.")]
    private static partial void LogBlobDeleteFailed(ILogger logger, Exception exception, string blobName);

    private sealed record UploadedFile(byte[] Bytes, ImageHeader? Header, bool TooLarge);
}