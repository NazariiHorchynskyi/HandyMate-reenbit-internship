using ServiceProvider.Application.Providers.GetProvider;

namespace ServiceProvider.Application.Providers.UpdateProfile;

/// <summary>
/// Replaces the whole Company profile (Story 1.5, P-21): name, phones, address and email. An edit made from an older version
/// is refused, so a save on one device never silently overwrites a save on another (Design Note 1.5-T1, decision B).
/// </summary>
public sealed class UpdateProfileCommandHandler(IProviderRepository repository, IFileStorage fileStorage)
{
    public async Task<UpdateProfileResult> HandleAsync(UpdateProfileCommand command, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(command);

        // Before loading: the answer to bad input does not depend on whether the id exists.
        var errors = CompanyProfileValidator.ValidateUpdate(command.BusinessName, command.Phones, command.Address, command.Email);
        if (errors.Count > 0)
        {
            return UpdateProfileResult.Invalid(errors);
        }

        var provider = await repository.FindAsync(command.ProviderId, cancellationToken);
        if (provider is null)
        {
            return UpdateProfileResult.NotFound();
        }

        if (provider.Version != command.Version)
        {
            return UpdateProfileResult.ChangedElsewhere();
        }

        provider.UpdateProfile(command.BusinessName!, [.. command.Phones!.Select(phone => phone!)], command.Address, command.Email);

        // A save that got in between the version check above and this one is caught by the database.
        return await repository.SaveChangesAsync(cancellationToken)
            ? UpdateProfileResult.Saved(await ProviderProfile.FromAsync(provider, fileStorage, cancellationToken))
            : UpdateProfileResult.ChangedElsewhere();
    }
}