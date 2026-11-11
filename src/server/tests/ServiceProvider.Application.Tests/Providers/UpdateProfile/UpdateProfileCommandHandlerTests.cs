using NSubstitute;

using ServiceProvider.Application.Providers;
using ServiceProvider.Application.Providers.UpdateProfile;
using ServiceProvider.Domain.Providers;

namespace ServiceProvider.Application.Tests.Providers.UpdateProfile;

public sealed class UpdateProfileCommandHandlerTests
{
    private static readonly DateTimeOffset UtcNow = new(2026, 11, 10, 12, 0, 0, TimeSpan.Zero);

    private readonly IProviderRepository _repository = Substitute.For<IProviderRepository>();
    private readonly UpdateProfileCommandHandler _handler;

    public UpdateProfileCommandHandlerTests() => _handler = new UpdateProfileCommandHandler(_repository);

    [Fact]
    public async Task Saves_the_whole_profile_and_returns_it_with_the_next_version()
    {
        var provider = OnboardedProvider();
        _repository.FindAsync(provider.Id, Arg.Any<CancellationToken>()).Returns(provider);
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(true);
        var command = new UpdateProfileCommand(
            provider.Id,
            " Ace Cleaning ",
            ["555-999-8888", "(555) 234-5678", "5557776666"],
            new ProfileAddressInput("12 Main St", " ", "Austin", "TX", "78701"),
            Version: 1);

        var result = await _handler.HandleAsync(command, CancellationToken.None);

        Assert.Equal(ProfileChangeStatus.Saved, result.Status);
        var profile = result.Profile!;
        Assert.Equal("Ace Cleaning", profile.BusinessName);
        Assert.Equal(["5559998888", "5552345678", "5557776666"], profile.Phones);
        Assert.Equal(PostalAddress.Create("12 Main St", null, "Austin", "TX", "78701"), profile.Address);
        Assert.Equal(2, profile.Version);
        Assert.True(profile.ReadyToSend);
        await _repository.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task A_partial_address_keeps_the_other_parts_empty()
    {
        var provider = OnboardedProvider();
        _repository.FindAsync(provider.Id, Arg.Any<CancellationToken>()).Returns(provider);
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(true);

        var result = await _handler.HandleAsync(
            new UpdateProfileCommand(provider.Id, "Ace", ["5552345678"], new ProfileAddressInput(null, null, "Austin", null, null), 1),
            CancellationToken.None);

        var address = result.Profile!.Address!;
        Assert.Equal("Austin", address.City);
        Assert.Null(address.Street);
        Assert.Null(address.Apartment);
        Assert.Null(address.State);
        Assert.Null(address.Zip);
    }

    [Fact]
    public async Task An_all_empty_address_is_returned_as_no_address()
    {
        var provider = OnboardedProvider();
        _repository.FindAsync(provider.Id, Arg.Any<CancellationToken>()).Returns(provider);
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(true);

        var result = await _handler.HandleAsync(
            new UpdateProfileCommand(provider.Id, "Ace", ["5552345678"], new ProfileAddressInput("", " ", null, null, ""), 1),
            CancellationToken.None);

        Assert.Null(result.Profile!.Address);
    }

    [Fact]
    public async Task Invalid_input_returns_every_field_error_without_loading()
    {
        var command = new UpdateProfileCommand(
            Guid.NewGuid(),
            new string('a', 31),
            ["5552345678", "123"],
            new ProfileAddressInput(new string('s', 90), null, "Austin", "XX", "1234"),
            Version: 0);

        var result = await _handler.HandleAsync(command, CancellationToken.None);

        Assert.Equal(ProfileChangeStatus.Invalid, result.Status);
        Assert.Equal(
            ["businessName", "phones[1]", "address", "address.state", "address.zip"],
            result.Errors.Select(error => error.Field));
        await _repository.DidNotReceiveWithAnyArgs().FindAsync(default, default);
    }

    [Fact]
    public async Task No_phones_is_phones_required()
    {
        var result = await _handler.HandleAsync(new UpdateProfileCommand(Guid.NewGuid(), "Ace", [], null, 0), CancellationToken.None);

        Assert.Equal(ProfileChangeStatus.Invalid, result.Status);
        Assert.Equal([new ProfileError(ProfileErrorCodes.PhonesRequired, "phones")], result.Errors);
    }

    [Fact]
    public async Task Missing_or_another_Providers_id_is_not_found()
    {
        _repository.FindAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>()).Returns((Provider?)null);

        var result = await _handler.HandleAsync(
            new UpdateProfileCommand(Guid.NewGuid(), "Ace", ["5552345678"], null, 0),
            CancellationToken.None);

        Assert.Equal(ProfileChangeStatus.NotFound, result.Status);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
    }

    [Theory]
    [InlineData(0)]
    [InlineData(2)]
    public async Task A_version_other_than_the_saved_one_is_changed_elsewhere(int version)
    {
        var provider = OnboardedProvider();
        _repository.FindAsync(provider.Id, Arg.Any<CancellationToken>()).Returns(provider);

        var result = await _handler.HandleAsync(
            new UpdateProfileCommand(provider.Id, "Other", ["5553456789"], null, version),
            CancellationToken.None);

        Assert.Equal(ProfileChangeStatus.ChangedElsewhere, result.Status);
        Assert.Equal("Ace", provider.BusinessName);
        Assert.Equal(1, provider.Version);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
    }

    [Fact]
    public async Task A_save_conflict_is_changed_elsewhere()
    {
        // Another save got in between the version check and this save.
        var provider = OnboardedProvider();
        _repository.FindAsync(provider.Id, Arg.Any<CancellationToken>()).Returns(provider);
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(false);

        var result = await _handler.HandleAsync(
            new UpdateProfileCommand(provider.Id, "Other", ["5553456789"], null, 1),
            CancellationToken.None);

        Assert.Equal(ProfileChangeStatus.ChangedElsewhere, result.Status);
        Assert.Null(result.Profile);
        await _repository.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task Null_command_throws()
    {
        await Assert.ThrowsAsync<ArgumentNullException>(() => _handler.HandleAsync(null!, CancellationToken.None));
    }

    /// <summary>A Provider after onboarding: name "Ace", one phone, version 1.</summary>
    private static Provider OnboardedProvider()
    {
        var provider = Provider.Create(Guid.NewGuid(), UtcNow, "America/Chicago");
        provider.CompleteOnboarding("Ace", "5552345678");
        return provider;
    }
}