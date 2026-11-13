using ServiceProvider.Application.Providers.UploadLogo;

namespace ServiceProvider.Application.Tests.Providers.UploadLogo;

public sealed class ImageHeaderInspectorTests
{
    [Fact]
    public void A_PNG_gives_its_size_from_the_IHDR_chunk()
    {
        var header = ImageHeaderInspector.Inspect(LogoImages.Png(640, 480));

        Assert.Equal(new ImageHeader(LogoImageFormat.Png, 640, 480), header);
        Assert.Equal("image/png", header!.ContentType);
        Assert.Equal("png", header.Extension);
    }

    [Fact]
    public void A_JPEG_gives_its_size_from_the_frame_header()
    {
        var header = ImageHeaderInspector.Inspect(LogoImages.Jpeg(300, 200));

        Assert.Equal(new ImageHeader(LogoImageFormat.Jpeg, 300, 200), header);
        Assert.Equal("image/jpeg", header!.ContentType);
        Assert.Equal("jpg", header.Extension);
    }

    [Fact]
    public void A_JPEG_with_a_large_EXIF_segment_before_the_frame_header_is_read()
    {
        var header = ImageHeaderInspector.Inspect(LogoImages.Jpeg(1024, 768, exifBytes: 60_000));

        Assert.Equal(new ImageHeader(LogoImageFormat.Jpeg, 1024, 768), header);
    }

    [Theory]
    [InlineData(0xC0)]
    [InlineData(0xC1)]
    [InlineData(0xC2)]
    [InlineData(0xCF)]
    public void Every_start_of_frame_marker_gives_the_size(int marker)
    {
        var header = ImageHeaderInspector.Inspect(LogoImages.Jpeg(50, 60, frameMarker: (byte)marker));

        Assert.Equal(new ImageHeader(LogoImageFormat.Jpeg, 50, 60), header);
    }

    [Fact]
    public void The_largest_sizes_are_read_as_they_are()
    {
        Assert.Equal(4096, ImageHeaderInspector.Inspect(LogoImages.Png(4096, 4097))!.Width);
        Assert.Equal(4097, ImageHeaderInspector.Inspect(LogoImages.Png(4096, 4097))!.Height);
        Assert.Equal(65535, ImageHeaderInspector.Inspect(LogoImages.Jpeg(65535, 65535))!.Width);
    }

    [Fact]
    public void A_PNG_size_above_int_MaxValue_is_cut_to_a_value_over_every_limit()
    {
        var png = LogoImages.Png(1, 1);
        png[16] = 0xFF;
        png[17] = 0xFF;
        png[18] = 0xFF;
        png[19] = 0xFF;

        Assert.Equal(int.MaxValue, ImageHeaderInspector.Inspect(png)!.Width);
    }

    [Theory]
    [MemberData(nameof(NotLogoImages))]
    public void Anything_else_is_not_a_logo_image(string name, byte[] content)
    {
        Assert.True(content is not null, name);

        Assert.Null(ImageHeaderInspector.Inspect(content));
    }

    public static TheoryData<string, byte[]> NotLogoImages() => new()
    {
        { "empty", [] },
        { "one byte", [0xFF] },
        { "text renamed to .png", "just some text, not an image at all, sorry"u8.ToArray() },
        { "GIF", [.. "GIF89a"u8, 0x01, 0x00, 0x01, 0x00, 0x80, 0x00, 0x00] },
        { "WebP", [.. "RIFF"u8, 0x24, 0, 0, 0, .. "WEBPVP8 "u8, 0x18, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
        { "HEIC", [0, 0, 0, 0x18, .. "ftypheic"u8, 0, 0, 0, 0, .. "mif1heic"u8] },
        { "BMP", [.. "BM"u8, 0x36, 0, 0, 0, 0, 0, 0, 0, 0x36, 0, 0, 0, 0x28, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0] },
        { "PNG signature only", LogoImages.Png(10, 10)[..8] },
        { "PNG cut inside the size", LogoImages.Png(10, 10)[..20] },
        { "PNG whose first chunk is not IHDR", LogoImages.PngWithFirstChunk("IDAT", 10, 10) },
        { "PNG of width 0", LogoImages.Png(0, 10) },
        { "PNG of height 0", LogoImages.Png(10, 0) },
        { "JPEG SOI only", [0xFF, 0xD8] },
        { "JPEG cut before the frame header", LogoImages.Jpeg(10, 10)[..6] },
        { "JPEG cut inside the size", LogoImages.Jpeg(10, 10)[..(LogoImages.Jpeg(10, 10).Length - 7)] },
        { "JPEG that goes to the scan without a frame header", [0xFF, 0xD8, 0xFF, 0xDA, 0x00, 0x02, 0xFF, 0xD9] },
        { "JPEG of width 0", LogoImages.Jpeg(0, 10) },
        { "JPEG with a segment length below 2", [0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x01, 0xFF, 0xC0] },
        { "JPEG with garbage between segments", [0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x04, 0x00, 0x00, 0x12, 0x34, 0x56, 0x78] },
    };
}