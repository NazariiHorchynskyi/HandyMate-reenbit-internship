using Microsoft.AspNetCore.Mvc;

namespace ServiceProvider.Api.Dto;

/// <summary>Multipart form of <c>PUT /api/providers/{id}/logo</c>.</summary>
public sealed class UploadLogoRequest
{
    // One line on purpose: a line break reaches openapi.json as \r\n on Windows and \n on Linux, so the committed file would never match the CI build.
    /// <summary>The logo file, in the form field <c>logo</c>: a JPG or PNG up to 2 MB and 4096 px on each side. Nullable on purpose: a missing file is the field error <c>profile.logo_type_invalid</c> from the handler, not a generic <c>validation.failed</c> from model binding.</summary>
    [FromForm(Name = "logo")]
    public IFormFile? Logo { get; init; }
}