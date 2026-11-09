using System.Reflection;

using Microsoft.AspNetCore.Mvc.ApplicationParts;
using Microsoft.AspNetCore.Mvc.Controllers;

using ServiceProvider.Api.Controllers;
using ServiceProvider.Infrastructure.Email;

namespace ServiceProvider.Api.Configuration;

/// <summary>Keeps <see cref="DevEmailController"/> only in Development with the SMTP provider; everywhere else the route is absent (404).</summary>
internal sealed class DevEmailControllerFeatureProvider(IHostEnvironment environment, IConfiguration configuration)
    : IApplicationFeatureProvider<ControllerFeature>
{
    public void PopulateFeature(IEnumerable<ApplicationPart> parts, ControllerFeature feature)
    {
        ArgumentNullException.ThrowIfNull(feature);

        if (IsEnabled())
        {
            return;
        }

        var controller = feature.Controllers.FirstOrDefault(type => type == typeof(DevEmailController).GetTypeInfo());
        if (controller is not null)
        {
            feature.Controllers.Remove(controller);
        }
    }

    private bool IsEnabled()
    {
        var provider = configuration[$"{EmailOptions.SectionName}:{nameof(EmailOptions.Provider)}"];
        return environment.IsDevelopment()
            && string.Equals(provider, nameof(EmailProvider.Smtp), StringComparison.OrdinalIgnoreCase);
    }
}