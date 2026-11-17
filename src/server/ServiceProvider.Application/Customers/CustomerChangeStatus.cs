namespace ServiceProvider.Application.Customers;

/// <summary>How a Customer create or edit ended.</summary>
public enum CustomerChangeStatus
{
    /// <summary>The Customer is saved.</summary>
    Saved,

    /// <summary>The input breaks a rule; nothing was loaded or saved.</summary>
    Invalid,

    /// <summary>The id does not exist or is another Provider's; the two are never told apart.</summary>
    NotFound,

    /// <summary>The Customer was changed by another save after the client read it; the client reloads it.</summary>
    ChangedElsewhere,

    /// <summary>
    /// Another Customer of the Provider has one of the phone numbers and the request did not say "save anyway"; nothing
    /// was saved (Design Note 2.1-T3).
    /// </summary>
    DuplicatePhone,
}