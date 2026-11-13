using NSubstitute;

using ServiceProvider.Application.Providers.GetProvider;

namespace ServiceProvider.Application.Tests.Providers.GetProvider;

public sealed class GetProviderQueryHandlerTests
{
    private static readonly Guid ProviderId = Guid.NewGuid();

    private readonly IProviderReader _reader = Substitute.For<IProviderReader>();
    private readonly GetProviderQueryHandler _handler;

    public GetProviderQueryHandlerTests() => _handler = new GetProviderQueryHandler(_reader);

    [Fact]
    public async Task Returns_the_readers_profile_for_the_id()
    {
        var profile = new ProviderProfile(
            ProviderId, "America/Chicago", new DateTimeOffset(2026, 11, 9, 12, 0, 0, TimeSpan.Zero), null, [], null, null, null, 0m, 0, false);
        _reader.FindAsync(ProviderId, Arg.Any<CancellationToken>()).Returns(profile);

        var result = await _handler.HandleAsync(new GetProviderQuery(ProviderId), CancellationToken.None);

        Assert.Same(profile, result);
    }

    [Fact]
    public async Task Returns_null_when_the_reader_finds_nothing()
    {
        // A missing id and another Provider's id look the same here: the reader finds nothing.
        _reader.FindAsync(ProviderId, Arg.Any<CancellationToken>()).Returns((ProviderProfile?)null);

        var result = await _handler.HandleAsync(new GetProviderQuery(ProviderId), CancellationToken.None);

        Assert.Null(result);
    }

    [Fact]
    public async Task Null_query_throws()
    {
        await Assert.ThrowsAsync<ArgumentNullException>(() => _handler.HandleAsync(null!, CancellationToken.None));
    }
}