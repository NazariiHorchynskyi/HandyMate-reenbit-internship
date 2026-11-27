using System.Data.Common;

using ServiceProvider.Application.Providers.GetProvider;

namespace ServiceProvider.Application.Auth.GetMe;

/// <summary>
/// Reads what the client needs to know about the signed-in user: the email, whether it is verified, the Provider id and
/// the Provider's time zone (Design Note 3.3-T2c, decision A2).
/// </summary>
public sealed class GetMeQueryHandler(IAccountService accountService, IProviderReader providerReader)
{
    /// <returns>
    /// The user, or null when the user no longer exists (the access token outlived the account). The time zone is null when
    /// the Provider row is missing or the read fails with a database error: the user is still returned, so the client is
    /// never signed out for it and uses the browser's zone.
    /// </returns>
    public async Task<GetMeResult?> HandleAsync(GetMeQuery query, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(query);

        var account = await accountService.FindEmailAsync(query.UserId, cancellationToken);
        if (account is null)
        {
            return null;
        }

        string? timeZoneId;
        try
        {
            timeZoneId = await providerReader.FindTimeZoneAsync(query.ProviderId, cancellationToken);
        }
        catch (DbException)
        {
            // The time zone is a convenience for the client: a failed read must not fail /api/me.
            timeZoneId = null;
        }

        return new GetMeResult(account.Email, account.EmailConfirmed, query.ProviderId, timeZoneId);
    }
}