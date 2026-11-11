using ServiceProvider.Application.Providers;

namespace ServiceProvider.Infrastructure.Persistence;

/// <summary>
/// Nobody is signed in: the default <see cref="ICurrentProvider"/> outside an HTTP request.
/// Fails closed: with it, <see cref="AppDbContext"/> finds no Provider-scoped rows.
/// </summary>
public sealed class NoCurrentProvider : ICurrentProvider
{
    public static readonly NoCurrentProvider Instance = new();

    private NoCurrentProvider()
    {
    }

    public Guid? ProviderId => null;
}