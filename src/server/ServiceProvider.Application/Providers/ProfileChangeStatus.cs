namespace ServiceProvider.Application.Providers;

/// <summary>How a Company profile change ended.</summary>
public enum ProfileChangeStatus
{
    /// <summary>The change is saved.</summary>
    Saved,

    /// <summary>The input breaks a rule; nothing was loaded or saved.</summary>
    Invalid,

    /// <summary>The id does not exist or is another Provider's; the two are never told apart.</summary>
    NotFound,

    /// <summary>The profile was changed by another save after the client read it; the client reloads it.</summary>
    ChangedElsewhere,
}