namespace ServiceProvider.Application.Jobs;

/// <summary>How deleting a Visit ended.</summary>
public enum VisitDeleteStatus
{
    /// <summary>The Visit is deleted.</summary>
    Deleted,

    /// <summary>A Job rule refuses it (the only Visit, or a Visit dated before today); nothing was saved.</summary>
    Invalid,

    /// <summary>The Job does not exist, is another Provider's, or the Visit is not this Job's (or was already deleted); the cases are never told apart.</summary>
    NotFound,

    /// <summary>Another save changed the Job after it was loaded; the client reloads it.</summary>
    ChangedElsewhere,
}