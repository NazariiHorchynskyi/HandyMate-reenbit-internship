namespace ServiceProvider.Application.Providers;

/// <summary>
/// Port: the Provider the current request acts for, from the <c>provider_id</c> claim of the access token.
/// Every Provider-scoped read is limited to it.
/// </summary>
public interface ICurrentProvider
{
    /// <summary>The signed-in Provider, or null when nobody is signed in (then Provider-scoped reads find nothing).</summary>
    Guid? ProviderId { get; }
}