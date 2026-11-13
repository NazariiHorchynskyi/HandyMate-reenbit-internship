namespace ServiceProvider.Application.Providers.UploadLogo;

/// <param name="ProviderId">The Provider to change; only the signed-in Provider's own id finds anything.</param>
/// <param name="Content">The uploaded file, read from its current position; null when no file was sent. The handler does not close it.</param>
public sealed record UploadLogoCommand(Guid ProviderId, Stream? Content);