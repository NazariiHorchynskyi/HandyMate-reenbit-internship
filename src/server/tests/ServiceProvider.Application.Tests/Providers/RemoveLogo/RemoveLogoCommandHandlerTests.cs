using NSubstitute;

using ServiceProvider.Application.Providers;
using ServiceProvider.Application.Providers.RemoveLogo;
using ServiceProvider.Domain.Providers;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Application.Tests.Providers.RemoveLogo;

public sealed class RemoveLogoCommandHandlerTests
{
    private static readonly DateTimeOffset UtcNow = new(2026, 11, 12, 12, 0, 0, TimeSpan.Zero);

    private readonly IProviderRepository _repository = Substitute.For<IProviderRepository>();
    private readonly FakeFileStorage _fileStorage = new();
    private readonly ListLogger<RemoveLogoCommandHandler> _logger = new();
    private readonly RemoveLogoCommandHandler _handler;

    public RemoveLogoCommandHandlerTests() => _handler = new RemoveLogoCommandHandler(_repository, _fileStorage, _logger);

    [Fact]
    public async Task Removing_a_logo_clears_the_link_raises_the_version_and_deletes_the_blob()
    {
        var provider = ProviderWithLogo();
        await GivenStoredLogoAsync(provider);
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(true);

        var result = await _handler.HandleAsync(new RemoveLogoCommand(provider.Id), CancellationToken.None);

        Assert.Equal(ProfileChangeStatus.Saved, result.Status);
        Assert.Null(result.Profile!.LogoUrl);
        Assert.Equal(2, result.Profile.Version);
        Assert.Null(provider.LogoBlobName);
        Assert.Empty(_fileStorage.BlobNames);
        Assert.Equal([$"logos/{provider.Id}/old.png"], _fileStorage.Deleted);
    }

    [Fact]
    public async Task The_blob_is_deleted_only_after_the_save()
    {
        var provider = ProviderWithLogo();
        await GivenStoredLogoAsync(provider);
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(_ =>
        {
            Assert.Empty(_fileStorage.Deleted);
            return true;
        });

        await _handler.HandleAsync(new RemoveLogoCommand(provider.Id), CancellationToken.None);

        Assert.Single(_fileStorage.Deleted);
    }

    [Fact]
    public async Task Without_a_logo_it_is_still_a_success_with_the_version_unchanged_and_nothing_saved()
    {
        var provider = Provider.Create(Guid.NewGuid(), UtcNow, "America/Chicago");
        provider.CompleteOnboarding("Ace", "5552345678");
        _repository.FindAsync(provider.Id, Arg.Any<CancellationToken>()).Returns(provider);

        var result = await _handler.HandleAsync(new RemoveLogoCommand(provider.Id), CancellationToken.None);

        Assert.Equal(ProfileChangeStatus.Saved, result.Status);
        Assert.Null(result.Profile!.LogoUrl);
        Assert.Equal(1, result.Profile.Version);
        Assert.Equal("Ace", result.Profile.BusinessName);
        await _repository.DidNotReceive().SaveChangesAsync(Arg.Any<CancellationToken>());
        Assert.Empty(_fileStorage.Deleted);
    }

    [Fact]
    public async Task A_failed_delete_is_only_logged_and_the_removal_still_succeeds()
    {
        var provider = ProviderWithLogo();
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(true);
        _fileStorage.DeleteFailure = new InvalidOperationException("storage is down");
        _repository.FindAsync(provider.Id, Arg.Any<CancellationToken>()).Returns(provider);

        var result = await _handler.HandleAsync(new RemoveLogoCommand(provider.Id), CancellationToken.None);

        Assert.Equal(ProfileChangeStatus.Saved, result.Status);
        Assert.Contains($"{provider.Id}/old.png", _logger.Text, StringComparison.Ordinal);
        Assert.Contains("storage is down", _logger.Text, StringComparison.Ordinal);
    }

    [Theory]
    [MemberData(nameof(CancelledDeletes))]
    public async Task A_delete_that_times_out_or_is_cancelled_is_only_logged_and_the_removal_still_succeeds(Exception failure)
    {
        var provider = ProviderWithLogo();
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(true);
        _fileStorage.DeleteFailure = failure;

        var result = await _handler.HandleAsync(new RemoveLogoCommand(provider.Id), CancellationToken.None);

        Assert.Equal(ProfileChangeStatus.Saved, result.Status);
        Assert.Contains($"{provider.Id}/old.png", _logger.Text, StringComparison.Ordinal);
    }

    public static TheoryData<Exception> CancelledDeletes() => new()
    {
        new OperationCanceledException("cancelled"),
        new TaskCanceledException("timed out"),
    };

    [Fact]
    public async Task Missing_or_another_Providers_id_is_not_found()
    {
        _repository.FindAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>()).Returns((Provider?)null);

        var result = await _handler.HandleAsync(new RemoveLogoCommand(Guid.NewGuid()), CancellationToken.None);

        Assert.Equal(ProfileChangeStatus.NotFound, result.Status);
        Assert.Empty(_fileStorage.Deleted);
    }

    [Fact]
    public async Task A_save_conflict_returns_changed_elsewhere_and_keeps_the_blob()
    {
        var provider = ProviderWithLogo();
        await GivenStoredLogoAsync(provider);
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(false);

        var result = await _handler.HandleAsync(new RemoveLogoCommand(provider.Id), CancellationToken.None);

        Assert.Equal(ProfileChangeStatus.ChangedElsewhere, result.Status);
        Assert.Single(_fileStorage.BlobNames);
        Assert.Empty(_fileStorage.Deleted);
    }

    private Provider ProviderWithLogo()
    {
        var provider = Provider.Create(Guid.NewGuid(), UtcNow, "America/Chicago");
        provider.SetLogo($"{provider.Id}/old.png");
        _repository.FindAsync(provider.Id, Arg.Any<CancellationToken>()).Returns(provider);
        return provider;
    }

    private Task GivenStoredLogoAsync(Provider provider) =>
        _fileStorage.UploadAsync("logos", provider.LogoBlobName!, new MemoryStream([1]), "image/png", CancellationToken.None);
}