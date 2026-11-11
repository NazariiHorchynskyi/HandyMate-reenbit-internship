namespace ServiceProvider.Domain.Providers;

/// <summary>
/// One phone number of the Company profile, part of its <see cref="Provider"/>: it loads, saves and is isolated
/// together with it (stored in the <c>ProviderPhones</c> table).
/// </summary>
public sealed class ProviderPhone
{
    // Used by EF Core to materialize rows.
    private ProviderPhone()
    {
        Number = string.Empty;
    }

    internal ProviderPhone(int position, string number)
    {
        Position = position;
        Number = number;
    }

    /// <summary>The place in the Provider's list, from 0; the first phone is the main one.</summary>
    public int Position { get; private set; }

    /// <summary>10 digits, e.g. <c>5552345678</c>; the client formats them for display.</summary>
    public string Number { get; internal set; }
}