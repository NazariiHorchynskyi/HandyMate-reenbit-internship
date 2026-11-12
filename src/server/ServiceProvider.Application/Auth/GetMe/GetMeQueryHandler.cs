namespace ServiceProvider.Application.Auth.GetMe;

/// <summary>Reads what the client needs to know about the signed-in user: the email, whether it is verified, and the Provider id.</summary>
public sealed class GetMeQueryHandler(IAccountService accountService)
{
    /// <returns>The user, or null when the user no longer exists (the access token outlived the account).</returns>
    public async Task<GetMeResult?> HandleAsync(GetMeQuery query, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(query);

        var account = await accountService.FindEmailAsync(query.UserId, cancellationToken);

        return account is null ? null : new GetMeResult(account.Email, account.EmailConfirmed, query.ProviderId);
    }
}