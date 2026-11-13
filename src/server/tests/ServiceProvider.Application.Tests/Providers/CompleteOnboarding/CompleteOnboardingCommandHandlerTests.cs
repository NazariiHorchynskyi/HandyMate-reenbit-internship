using NSubstitute;

using ServiceProvider.Application.Providers;
using ServiceProvider.Application.Providers.CompleteOnboarding;
using ServiceProvider.Domain.Providers;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Application.Tests.Providers.CompleteOnboarding;

public sealed class CompleteOnboardingCommandHandlerTests
{
    private static readonly DateTimeOffset UtcNow = new(2026, 11, 10, 12, 0, 0, TimeSpan.Zero);

    private readonly IProviderRepository _repository = Substitute.For<IProviderRepository>();
    private readonly FakeFileStorage _fileStorage = new();
    private readonly CompleteOnboardingCommandHandler _handler;

    public CompleteOnboardingCommandHandlerTests() => _handler = new CompleteOnboardingCommandHandler(_repository, _fileStorage);

    [Fact]
    public async Task Saves_the_name_and_the_phone_and_returns_the_profile()
    {
        var provider = NewProvider();
        _repository.FindAsync(provider.Id, Arg.Any<CancellationToken>()).Returns(provider);
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(true);

        var result = await _handler.HandleAsync(new CompleteOnboardingCommand(provider.Id, "Ace", "(555) 234-5678"), CancellationToken.None);

        Assert.Equal(ProfileChangeStatus.Saved, result.Status);
        var profile = result.Profile!;
        Assert.Equal(provider.Id, profile.Id);
        Assert.Equal("Ace", profile.BusinessName);
        Assert.Equal(["5552345678"], profile.Phones);
        Assert.Null(profile.Address);
        Assert.Equal(1, profile.Version);
        Assert.True(profile.ReadyToSend);
        await _repository.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    [Theory]
    [InlineData(null)]
    [InlineData("  ")]
    public async Task No_name_is_business_name_required_without_loading(string? businessName)
    {
        var result = await _handler.HandleAsync(
            new CompleteOnboardingCommand(Guid.NewGuid(), businessName, "5552345678"),
            CancellationToken.None);

        Assert.Equal(ProfileChangeStatus.Invalid, result.Status);
        Assert.Equal([new ProfileError(ProfileErrorCodes.BusinessNameRequired, "businessName")], result.Errors);
        await _repository.DidNotReceiveWithAnyArgs().FindAsync(default, default);
    }

    [Fact]
    public async Task No_name_and_no_phone_returns_both_required_errors()
    {
        var result = await _handler.HandleAsync(new CompleteOnboardingCommand(Guid.NewGuid(), null, ""), CancellationToken.None);

        Assert.Equal(ProfileChangeStatus.Invalid, result.Status);
        Assert.Equal(
            [
                new ProfileError(ProfileErrorCodes.BusinessNameRequired, "businessName"),
                new ProfileError(ProfileErrorCodes.PhoneRequired, "phone"),
            ],
            result.Errors);
    }

    [Fact]
    public async Task Invalid_input_returns_every_field_error_without_loading()
    {
        var result = await _handler.HandleAsync(
            new CompleteOnboardingCommand(Guid.NewGuid(), new string('a', 31), ""),
            CancellationToken.None);

        Assert.Equal(ProfileChangeStatus.Invalid, result.Status);
        Assert.Equal(
            [new ProfileError(ProfileErrorCodes.TooLong, "businessName"), new ProfileError(ProfileErrorCodes.PhoneRequired, "phone")],
            result.Errors);
        await _repository.DidNotReceiveWithAnyArgs().FindAsync(default, default);
    }

    [Fact]
    public async Task Missing_or_another_Providers_id_is_not_found()
    {
        _repository.FindAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>()).Returns((Provider?)null);

        var result = await _handler.HandleAsync(new CompleteOnboardingCommand(Guid.NewGuid(), "Ace", "5552345678"), CancellationToken.None);

        Assert.Equal(ProfileChangeStatus.NotFound, result.Status);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
    }

    [Fact]
    public async Task A_save_conflict_reloads_and_saves_again()
    {
        // A double tap: the other request saved first. Onboarding has no version check, so it overwrites.
        var stale = NewProvider();
        var reloaded = NewProvider();
        _repository.FindAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>()).Returns(stale, reloaded);
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(false, true);

        var result = await _handler.HandleAsync(new CompleteOnboardingCommand(stale.Id, "Ace", "5552345678"), CancellationToken.None);

        Assert.Equal(ProfileChangeStatus.Saved, result.Status);
        Assert.Equal(reloaded.Id, result.Profile!.Id);
        await _repository.Received(2).SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task Conflicts_on_every_attempt_return_changed_elsewhere()
    {
        _repository.FindAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>()).Returns(_ => NewProvider());
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(false);

        var result = await _handler.HandleAsync(new CompleteOnboardingCommand(Guid.NewGuid(), "Ace", "5552345678"), CancellationToken.None);

        Assert.Equal(ProfileChangeStatus.ChangedElsewhere, result.Status);
        await _repository.Received(CompleteOnboardingCommandHandler.MaxSaveAttempts).SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task The_saved_profile_carries_the_logo_link_of_a_Provider_with_a_logo()
    {
        var provider = NewProvider();
        provider.SetLogo($"{provider.Id}/logo.png");
        _repository.FindAsync(provider.Id, Arg.Any<CancellationToken>()).Returns(provider);
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(true);

        var result = await _handler.HandleAsync(new CompleteOnboardingCommand(provider.Id, "Ace", "5552345678"), CancellationToken.None);

        Assert.Equal($"{FakeFileStorage.LinkPrefix}logos/{provider.Id}/logo.png?sig=fake", result.Profile!.LogoUrl);
    }

    [Fact]
    public async Task Null_command_throws()
    {
        await Assert.ThrowsAsync<ArgumentNullException>(() => _handler.HandleAsync(null!, CancellationToken.None));
    }

    private static Provider NewProvider() => Provider.Create(Guid.NewGuid(), UtcNow, "America/Chicago");
}