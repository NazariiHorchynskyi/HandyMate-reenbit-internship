using ServiceProvider.Application.Providers.GetProvider;
using ServiceProvider.Domain.Providers;

namespace ServiceProvider.Application.Providers.UpdateTaxAndTimeZone;

/// <summary>
/// Replaces the Tax settings and the time zone (Story 1.8, P-23) in one save. It uses the same edit-conflict version as
/// the Company profile, so an edit made from an older version is refused (Design Note 1.8-T1, decision E).
/// </summary>
public sealed class UpdateTaxAndTimeZoneCommandHandler(IProviderRepository repository, IFileStorage fileStorage)
{
    public async Task<UpdateTaxAndTimeZoneResult> HandleAsync(UpdateTaxAndTimeZoneCommand command, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(command);

        // Before loading: the answer to bad input does not depend on whether the id exists.
        var errors = TaxAndTimeZoneValidator.Validate(command.TaxName, command.TaxRate, command.TimeZoneId);
        if (errors.Count > 0)
        {
            return UpdateTaxAndTimeZoneResult.Invalid(errors);
        }

        var provider = await repository.FindAsync(command.ProviderId, cancellationToken);
        if (provider is null)
        {
            return UpdateTaxAndTimeZoneResult.NotFound();
        }

        if (provider.Version != command.Version)
        {
            return UpdateTaxAndTimeZoneResult.ChangedElsewhere();
        }

        provider.UpdateTaxAndTimeZone(TaxSettings.Create(command.TaxName, command.TaxRate!.Value), command.TimeZoneId!);

        // A save that got in between the version check above and this one is caught by the database.
        return await repository.SaveChangesAsync(cancellationToken)
            ? UpdateTaxAndTimeZoneResult.Saved(await ProviderProfile.FromAsync(provider, fileStorage, cancellationToken))
            : UpdateTaxAndTimeZoneResult.ChangedElsewhere();
    }
}