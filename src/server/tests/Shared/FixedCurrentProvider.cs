using ServiceProvider.Application.Providers;

namespace ServiceProvider.Tests.Shared;

/// <summary>
/// A signed-in Provider fixed for a test: the <see cref="ICurrentProvider"/> an HTTP request of that Provider gives.
/// The counterpart of <c>NoCurrentProvider</c> (nobody signed in).
/// </summary>
internal sealed class FixedCurrentProvider(Guid providerId) : ICurrentProvider
{
    public Guid? ProviderId => providerId;
}