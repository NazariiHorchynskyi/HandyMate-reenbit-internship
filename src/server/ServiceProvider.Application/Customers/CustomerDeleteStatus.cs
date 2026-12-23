namespace ServiceProvider.Application.Customers;

/// <summary>How deleting a Customer ended (Story 2.3, Design Note 2.3-T6).</summary>
public enum CustomerDeleteStatus
{
    /// <summary>The Customer is deleted, with their phones and Addresses.</summary>
    Deleted,

    /// <summary>The Customer does not exist, was already deleted, or is another Provider's; the cases are never told apart.</summary>
    NotFound,

    /// <summary>The Customer has a Job, in any status, or is archived; nothing was deleted.</summary>
    CannotBeDeleted,
}