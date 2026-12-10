using ServiceProvider.Application.Estimates;

namespace ServiceProvider.Api.Dto;

/// <summary>The company block of an Estimate or an Invoice, read live from the Provider's profile: a changed profile shows on an Estimate or an Invoice already made.</summary>
/// <param name="LogoUrl">A link to the logo that works for 15 minutes; null when the Provider has no logo.</param>
/// <param name="BusinessName">The business name; null when not set.</param>
/// <param name="Phones">The phone numbers as 10 digits each, in the Provider's order. The client formats them.</param>
/// <param name="Address">The company address; null when none.</param>
public sealed record EstimateCompanyResponse(string? LogoUrl, string? BusinessName, IReadOnlyList<string> Phones, string? Address)
{
    public static EstimateCompanyResponse From(EstimateCompany company)
    {
        ArgumentNullException.ThrowIfNull(company);

        return new EstimateCompanyResponse(company.LogoUrl, company.BusinessName, company.Phones, company.Address);
    }
}