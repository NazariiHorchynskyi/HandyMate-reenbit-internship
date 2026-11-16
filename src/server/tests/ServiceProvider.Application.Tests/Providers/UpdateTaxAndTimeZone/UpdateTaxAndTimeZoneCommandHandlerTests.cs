using NSubstitute;

using ServiceProvider.Application.Providers;
using ServiceProvider.Application.Providers.UpdateTaxAndTimeZone;
using ServiceProvider.Domain.Providers;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Application.Tests.Providers.UpdateTaxAndTimeZone;

public sealed class UpdateTaxAndTimeZoneCommandHandlerTests
{
    private static readonly DateTimeOffset UtcNow = new(2026, 11, 13, 12, 0, 0, TimeSpan.Zero);

    private readonly IProviderRepository _repository = Substitute.For<IProviderRepository>();
    private readonly FakeFileStorage _fileStorage = new();
    private readonly UpdateTaxAndTimeZoneCommandHandler _handler;

    public UpdateTaxAndTimeZoneCommandHandlerTests() => _handler = new UpdateTaxAndTimeZoneCommandHandler(_repository, _fileStorage);

    [Fact]
    public async Task Saves_the_tax_and_the_time_zone_and_returns_the_profile_with_the_next_version()
    {
        var provider = OnboardedProvider();
        _repository.FindAsync(provider.Id, Arg.Any<CancellationToken>()).Returns(provider);
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(true);

        var result = await _handler.HandleAsync(
            new UpdateTaxAndTimeZoneCommand(provider.Id, " Sales  tax ", 8.875m, "America/Denver", Version: 1),
            CancellationToken.None);

        Assert.Equal(ProfileChangeStatus.Saved, result.Status);
        var profile = result.Profile!;
        Assert.Equal("Sales tax", profile.TaxName);
        Assert.Equal(8.875m, profile.TaxRate);
        Assert.Equal("America/Denver", profile.TimeZoneId);
        Assert.Equal(2, profile.Version);
        Assert.Equal("Ace", profile.BusinessName);
        Assert.Equal(["5552345678"], profile.Phones);
        await _repository.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    [Theory]
    [InlineData(null)]
    [InlineData("Sales tax")]
    [InlineData("Tax 2 #")]
    public async Task Rate_0_saves_no_tax_whatever_the_name(string? taxName)
    {
        var provider = OnboardedProvider();
        provider.UpdateTaxAndTimeZone(TaxSettings.Create("Sales tax", 5m), "America/Chicago");
        _repository.FindAsync(provider.Id, Arg.Any<CancellationToken>()).Returns(provider);
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(true);

        var result = await _handler.HandleAsync(
            new UpdateTaxAndTimeZoneCommand(provider.Id, taxName, 0m, "America/Chicago", Version: 2),
            CancellationToken.None);

        Assert.Equal(ProfileChangeStatus.Saved, result.Status);
        Assert.Null(result.Profile!.TaxName);
        Assert.Equal(0m, result.Profile.TaxRate);
        Assert.Equal(TaxSettings.None, provider.TaxSettings);
    }

    [Fact]
    public async Task Invalid_input_returns_every_field_error_without_loading()
    {
        var result = await _handler.HandleAsync(
            new UpdateTaxAndTimeZoneCommand(Guid.NewGuid(), "Tax 2", 101m, "Europe/Kyiv", Version: 0),
            CancellationToken.None);

        Assert.Equal(ProfileChangeStatus.Invalid, result.Status);
        Assert.Equal(
            [
                new ProfileError(ProfileErrorCodes.TaxNameInvalid, "taxName"),
                new ProfileError(ProfileErrorCodes.TaxRateInvalid, "taxRate"),
                new ProfileError(ProfileErrorCodes.TimeZoneInvalid, "timeZoneId"),
            ],
            result.Errors);
        await _repository.DidNotReceiveWithAnyArgs().FindAsync(default, default);
    }

    [Fact]
    public async Task A_rate_above_0_without_a_name_is_tax_name_required()
    {
        var result = await _handler.HandleAsync(
            new UpdateTaxAndTimeZoneCommand(Guid.NewGuid(), "  ", 5m, "America/Chicago", Version: 0),
            CancellationToken.None);

        Assert.Equal(ProfileChangeStatus.Invalid, result.Status);
        Assert.Equal([new ProfileError(ProfileErrorCodes.TaxNameRequired, "taxName")], result.Errors);
    }

    [Fact]
    public async Task A_missing_rate_is_tax_rate_required()
    {
        var result = await _handler.HandleAsync(
            new UpdateTaxAndTimeZoneCommand(Guid.NewGuid(), "Sales tax", null, "America/Chicago", Version: 0),
            CancellationToken.None);

        Assert.Equal(ProfileChangeStatus.Invalid, result.Status);
        Assert.Equal([new ProfileError(ProfileErrorCodes.TaxRateRequired, "taxRate")], result.Errors);
    }

    [Fact]
    public async Task Missing_or_another_Providers_id_is_not_found()
    {
        _repository.FindAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>()).Returns((Provider?)null);

        var result = await _handler.HandleAsync(
            new UpdateTaxAndTimeZoneCommand(Guid.NewGuid(), "Sales tax", 5m, "America/Chicago", 0),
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
            new UpdateTaxAndTimeZoneCommand(provider.Id, "Sales tax", 5m, "America/Denver", version),
            CancellationToken.None);

        Assert.Equal(ProfileChangeStatus.ChangedElsewhere, result.Status);
        Assert.Equal(TaxSettings.None, provider.TaxSettings);
        Assert.Equal("America/Chicago", provider.TimeZoneId);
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
            new UpdateTaxAndTimeZoneCommand(provider.Id, "Sales tax", 5m, "America/Chicago", 1),
            CancellationToken.None);

        Assert.Equal(ProfileChangeStatus.ChangedElsewhere, result.Status);
        Assert.Null(result.Profile);
        await _repository.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task The_saved_profile_keeps_the_logo_link()
    {
        var provider = OnboardedProvider();
        provider.SetLogo($"{provider.Id}/logo.png");
        _repository.FindAsync(provider.Id, Arg.Any<CancellationToken>()).Returns(provider);
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(true);

        var result = await _handler.HandleAsync(
            new UpdateTaxAndTimeZoneCommand(provider.Id, "Sales tax", 5m, "America/Chicago", 2),
            CancellationToken.None);

        Assert.Equal($"{FakeFileStorage.LinkPrefix}logos/{provider.Id}/logo.png?sig=fake", result.Profile!.LogoUrl);
    }

    [Fact]
    public async Task Null_command_throws()
    {
        await Assert.ThrowsAsync<ArgumentNullException>(() => _handler.HandleAsync(null!, CancellationToken.None));
    }

    /// <summary>A Provider after onboarding: name "Ace", one phone, time zone "America/Chicago", no tax, version 1.</summary>
    private static Provider OnboardedProvider()
    {
        var provider = Provider.Create(Guid.NewGuid(), UtcNow, "America/Chicago");
        provider.CompleteOnboarding("Ace", "5552345678");
        return provider;
    }
}