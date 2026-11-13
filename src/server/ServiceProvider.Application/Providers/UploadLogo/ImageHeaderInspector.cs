namespace ServiceProvider.Application.Providers.UploadLogo;

/// <summary>The image formats a logo may have.</summary>
public enum LogoImageFormat
{
    Png,
    Jpeg,
}

/// <summary>What the header of an image file says.</summary>
/// <param name="Format">The format, from the first bytes.</param>
/// <param name="Width">Width in pixels.</param>
/// <param name="Height">Height in pixels.</param>
public sealed record ImageHeader(LogoImageFormat Format, int Width, int Height)
{
    /// <summary>The <c>Content-Type</c> of the format.</summary>
    public string ContentType => Format == LogoImageFormat.Png ? "image/png" : "image/jpeg";

    /// <summary>The blob name extension of the format, without the dot.</summary>
    public string Extension => Format == LogoImageFormat.Png ? "png" : "jpg";
}

/// <summary>
/// Reads the type and the size of a PNG or JPEG from the file header, in plain code (no image library, no framework
/// types). The type comes from the first bytes, never from the <c>Content-Type</c> the client sent. Only the header is
/// checked: a file that passes may still fail to open.
/// </summary>
public static class ImageHeaderInspector
{
    /// <summary>The PNG signature (8 bytes), the IHDR length and type (8) and the width and height (8).</summary>
    private const int PngHeaderLength = 24;

    private static ReadOnlySpan<byte> PngSignature => [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A];

    private static ReadOnlySpan<byte> PngHeaderChunkType => [0x49, 0x48, 0x44, 0x52];

    /// <param name="content">The first bytes of the file; a JPEG needs the bytes up to its frame header.</param>
    /// <returns>The format and size; null when it is not a PNG or JPEG, or the header is damaged, cut short or has no size.</returns>
    public static ImageHeader? Inspect(ReadOnlySpan<byte> content) =>
        content.StartsWith(PngSignature) ? InspectPng(content) : InspectJpeg(content);

    private static ImageHeader? InspectPng(ReadOnlySpan<byte> content)
    {
        // The first chunk of every PNG is IHDR (13 bytes of data), which starts with the width and the height.
        if (content.Length < PngHeaderLength || !content.Slice(12, 4).SequenceEqual(PngHeaderChunkType))
        {
            return null;
        }

        var width = ReadInt32BigEndian(content[16..]);
        var height = ReadInt32BigEndian(content[20..]);
        return width > 0 && height > 0 ? new ImageHeader(LogoImageFormat.Png, width, height) : null;
    }

    private static ImageHeader? InspectJpeg(ReadOnlySpan<byte> content)
    {
        // SOI (FF D8), then FF and the first marker.
        if (content.Length < 4 || content[0] != 0xFF || content[1] != 0xD8 || content[2] != 0xFF)
        {
            return null;
        }

        var position = 2;
        while (position + 1 < content.Length)
        {
            if (content[position] != 0xFF)
            {
                return null;
            }

            // Any number of FF fill bytes may come before the marker byte.
            while (position < content.Length && content[position] == 0xFF)
            {
                position++;
            }

            if (position >= content.Length)
            {
                return null;
            }

            var marker = content[position++];

            // Markers without a length (TEM, RSTn, SOI): nothing to skip.
            if (marker is 0x01 or (>= 0xD0 and <= 0xD8))
            {
                continue;
            }

            // EOI, or the scan starts, before any frame header: there is no size to read.
            if (marker is 0xD9 or 0xDA || position + 2 > content.Length)
            {
                return null;
            }

            var length = (content[position] << 8) | content[position + 1];
            if (length < 2)
            {
                return null;
            }

            if (IsStartOfFrame(marker))
            {
                // Length (2), precision (1), height (2), width (2).
                if (length < 8 || position + 7 > content.Length)
                {
                    return null;
                }

                var height = (content[position + 3] << 8) | content[position + 4];
                var width = (content[position + 5] << 8) | content[position + 6];
                return width > 0 && height > 0 ? new ImageHeader(LogoImageFormat.Jpeg, width, height) : null;
            }

            position += length;
        }

        return null;
    }

    // SOF0 to SOF15, except DHT (C4), JPG (C8) and DAC (CC), which share the range.
    private static bool IsStartOfFrame(byte marker) => marker is >= 0xC0 and <= 0xCF and not (0xC4 or 0xC8 or 0xCC);

    // A size above int.MaxValue is cut to a value that is over the limit anyway.
    private static int ReadInt32BigEndian(ReadOnlySpan<byte> bytes)
    {
        var value = ((uint)bytes[0] << 24) | ((uint)bytes[1] << 16) | ((uint)bytes[2] << 8) | bytes[3];
        return value > int.MaxValue ? int.MaxValue : (int)value;
    }
}