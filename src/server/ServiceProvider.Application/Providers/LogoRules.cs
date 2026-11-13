namespace ServiceProvider.Application.Providers;

/// <summary>The limits of the Company logo (Story 1.7, Design Notes 1.7-T3 and 1.7-T4: 1 MB). The upload handler checks them before anything is stored.</summary>
public static class LogoRules
{
    /// <summary>The largest logo file: 1 MB.</summary>
    public const int MaxBytes = 1 * 1024 * 1024;

    /// <summary>The largest width or height in pixels, read from the file header. A guard only: the screen downsizes to 512 px.</summary>
    public const int MaxSide = 4096;

    /// <summary>How long the clean-up delete of a logo blob may take before it is given up and only logged.</summary>
    public static readonly TimeSpan BlobDeleteTimeout = TimeSpan.FromSeconds(10);

    /// <summary>How long a read link in <c>logoUrl</c> stays valid.</summary>
    public static readonly TimeSpan ReadLinkLifetime = TimeSpan.FromMinutes(15);

    /// <summary>How far in the past a read link starts, so a small clock difference between servers does not refuse it.</summary>
    public static readonly TimeSpan ReadLinkClockSkew = TimeSpan.FromMinutes(5);
}