namespace ServiceProvider.Application.Tests.Providers.UploadLogo;

/// <summary>Builds the first bytes of PNG and JPEG files with a chosen size, for header checks. They are not images that open.</summary>
internal static class LogoImages
{
    /// <summary>A PNG header: signature, IHDR chunk and the end marker.</summary>
    public static byte[] Png(int width, int height) => PngWithFirstChunk("IHDR", width, height);

    public static byte[] PngWithFirstChunk(string chunkType, int width, int height)
    {
        using var stream = new MemoryStream();
        stream.Write([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]);
        stream.Write([0, 0, 0, 13]);
        stream.Write(System.Text.Encoding.ASCII.GetBytes(chunkType));
        stream.Write(BigEndian(width));
        stream.Write(BigEndian(height));
        stream.Write([8, 6, 0, 0, 0]);
        stream.Write([0, 0, 0, 0]);
        stream.Write([0, 0, 0, 0, .. "IEND"u8, 0xAE, 0x42, 0x60, 0x82]);
        return stream.ToArray();
    }

    /// <summary>A JPEG header: SOI, a JFIF segment, an optional EXIF segment of <paramref name="exifBytes"/> bytes, the frame header and the end marker.</summary>
    public static byte[] Jpeg(int width, int height, int exifBytes = 0, byte frameMarker = 0xC0)
    {
        using var stream = new MemoryStream();
        stream.Write([0xFF, 0xD8]);
        stream.Write([0xFF, 0xE0, 0x00, 0x10, .. "JFIF"u8, 0x00, 0x01, 0x01, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00]);
        if (exifBytes > 0)
        {
            var length = exifBytes + 2;
            stream.Write([0xFF, 0xE1, (byte)(length >> 8), (byte)(length & 0xFF)]);
            stream.Write(new byte[exifBytes]);
        }

        stream.Write([0xFF, frameMarker, 0x00, 0x0B, 0x08, (byte)(height >> 8), (byte)(height & 0xFF), (byte)(width >> 8), (byte)(width & 0xFF), 0x01, 0x01, 0x11, 0x00]);
        stream.Write([0xFF, 0xD9]);
        return stream.ToArray();
    }

    /// <summary>A file of exactly <paramref name="length"/> bytes that starts with a valid PNG header: the rest is padding after the header.</summary>
    public static byte[] PngOfLength(int length, int width = 10, int height = 10)
    {
        var header = Png(width, height);
        var file = new byte[Math.Max(length, header.Length)];
        header.CopyTo(file, 0);
        return file;
    }

    private static byte[] BigEndian(int value) => [(byte)(value >> 24), (byte)(value >> 16), (byte)(value >> 8), (byte)value];
}