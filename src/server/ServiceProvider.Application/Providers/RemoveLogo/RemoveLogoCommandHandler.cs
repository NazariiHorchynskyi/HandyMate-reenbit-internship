using Microsoft.Extensions.Logging;

using ServiceProvider.Application.Providers.GetProvider;

namespace ServiceProvider.Application.Providers.RemoveLogo;

/// <summary>
/// Removes the Company logo (Story 1.7): clears the reference, raises the profile version and deletes the blob after
/// the save. A Provider without a logo is not an error: the profile comes back unchanged, version included.
/// </summary>
public sealed partial class RemoveLogoCommandHandler(
    IProviderRepository repository,
    IFileStorage fileStorage,
    ILogger<RemoveLogoCommandHandler> logger)
{
    /// <summary>The event name is the key for alerts and metrics; do not rename it.</summary>
    public const string BlobDeleteFailedEventName = "LogoBlobDeleteFailed";

    public async Task<RemoveLogoResult> HandleAsync(RemoveLogoCommand command, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(command);

        var provider = await repository.FindAsync(command.ProviderId, cancellationToken);
        if (provider is null)
        {
            return RemoveLogoResult.NotFound();
        }

        if (provider.LogoBlobName is not { } blobName)
        {
            return RemoveLogoResult.Saved(await ProviderProfile.FromAsync(provider, fileStorage, cancellationToken));
        }

        provider.RemoveLogo();
        if (!await repository.SaveChangesAsync(cancellationToken))
        {
            return RemoveLogoResult.ChangedElsewhere();
        }

        await TryDeleteAsync(blobName);

        return RemoveLogoResult.Saved(await ProviderProfile.FromAsync(provider, fileStorage, cancellationToken));
    }

    // Best effort: a blob that stays behind is a few kilobytes, and the profile is already right. Not cancelled with the
    // request: the clean-up should still run when the client gave up.
    private async Task TryDeleteAsync(string blobName)
    {
        try
        {
            await fileStorage.DeleteAsync(IFileStorage.LogosContainer, blobName, CancellationToken.None);
        }
        catch (Exception exception) when (exception is not OperationCanceledException)
        {
            LogBlobDeleteFailed(logger, exception, blobName);
        }
    }

    [LoggerMessage(
        EventId = 2102,
        EventName = BlobDeleteFailedEventName,
        Level = LogLevel.Warning,
        Message = "A logo blob could not be deleted and stays in storage: {BlobName}.")]
    private static partial void LogBlobDeleteFailed(ILogger logger, Exception exception, string blobName);
}