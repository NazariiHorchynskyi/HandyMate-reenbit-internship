using Microsoft.AspNetCore.Identity;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

using ServiceProvider.Application.Auth;
using ServiceProvider.Domain.Providers;
using ServiceProvider.Infrastructure.Persistence;

namespace ServiceProvider.Infrastructure.Identity;

/// <summary>Creates the Identity user and its Provider in one database transaction, checks credentials, and resets and changes passwords.</summary>
public sealed partial class AccountService(
    AppDbContext dbContext,
    UserManager<ApplicationUser> userManager,
    ILogger<AccountService> logger) : IAccountService
{
    /// <summary>
    /// The event name of a reset link that was refused. A burst right after a deploy is how lost Data Protection keys
    /// show up; the client gets the same answer as for any wrong link.
    /// </summary>
    public const string ResetLinkRejectedEventName = "PasswordResetLinkRejected";

    // SQL Server errors for a duplicate key: 2601 (unique index), 2627 (unique or primary key constraint).
    private static readonly HashSet<int> UniqueViolationErrorNumbers = [2601, 2627];

    private static readonly HashSet<string> DuplicateErrorCodes =
    [
        nameof(IdentityErrorDescriber.DuplicateEmail),
        nameof(IdentityErrorDescriber.DuplicateUserName),
    ];

    public async Task<CreateAccountResult> CreateAsync(
        string email,
        string password,
        Provider provider,
        CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(provider);

        // UserManager saves through the same scoped AppDbContext, so both inserts share this transaction.
        // Disposing it without CommitAsync rolls everything back: no user is left without a Provider.
        await using var transaction = await dbContext.Database.BeginTransactionAsync(cancellationToken);

        var user = new ApplicationUser { Id = provider.UserId, UserName = email, Email = email };

        try
        {
            // Hashes the password (salted PBKDF2) and checks D2 and email uniqueness before inserting.
            var identityResult = await userManager.CreateAsync(user, password);
            if (!identityResult.Succeeded)
            {
                return ToFailure(identityResult);
            }

            dbContext.Providers.Add(provider);
            await dbContext.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException exception) when (IsUniqueViolation(exception))
        {
            // A parallel sign-up with the same email passed the check first; the unique index stopped this one.
            LogEmailTaken(logger);
            return CreateAccountResult.EmailTaken;
        }

        await transaction.CommitAsync(cancellationToken);

        return CreateAccountResult.Created;
    }

    public async Task<CredentialsResult> FindByCredentialsAsync(
        string email,
        string password,
        CancellationToken cancellationToken)
    {
        // No dummy hash for an unknown email: sign-in now says that the email has no account, so equal timing hides
        // nothing (Design Note 1.4-T5).
        var user = await userManager.FindByEmailAsync(email);
        if (user is null)
        {
            return CredentialsResult.UnknownEmail;
        }

        // Also upgrades an old hash format when needed (Identity rehashes on success).
        if (!await userManager.CheckPasswordAsync(user, password))
        {
            return CredentialsResult.WrongPassword;
        }

        var providerId = await FindProviderIdAsync(user.Id, cancellationToken);
        return providerId is { } id
            ? CredentialsResult.Found(new AccountIds(user.Id, id))
            : CredentialsResult.WrongPassword;
    }

    public async Task<Guid?> FindProviderIdAsync(Guid userId, CancellationToken cancellationToken) =>
        await dbContext.Providers
            // Opt-out of Provider isolation (Design Note 1.3-T5, section 2): sign-in and refresh have no access token
            // yet, so there is no current Provider; the Provider is found by the user who has just proved who they are.
            // Returns only the id, never another Provider's data.
            .IgnoreQueryFilters([AppDbContext.ProviderIsolationFilter])
            .Where(p => p.UserId == userId)
            .Select(p => (Guid?)p.Id)
            .SingleOrDefaultAsync(cancellationToken);

    public async Task<AccountEmail?> FindEmailAsync(Guid userId, CancellationToken cancellationToken)
    {
        var user = await dbContext.Users
            .AsNoTracking()
            .Where(u => u.Id == userId)
            .Select(u => new { u.Email, u.EmailConfirmed })
            .SingleOrDefaultAsync(cancellationToken);

        return user?.Email is { } email ? new AccountEmail(email, user.EmailConfirmed) : null;
    }

    public async Task<PasswordResetToken?> CreatePasswordResetTokenAsync(string email, CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();

        var user = await userManager.FindByEmailAsync(email);
        if (user?.Email is not { } storedEmail)
        {
            return null;
        }

        // The stamp is not changed here: otherwise anyone who knows an email could cancel that user's open links
        // by requesting new ones (Design Note 1.4-T1, decision 2).
        var token = await userManager.GeneratePasswordResetTokenAsync(user);
        return new PasswordResetToken(user.Id, storedEmail, token);
    }

    public async Task<bool> IsPasswordResetTokenValidAsync(Guid userId, string token, CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();

        var user = await userManager.FindByIdAsync(userId.ToString());
        if (user is null)
        {
            return false;
        }

        var valid = await userManager.VerifyUserTokenAsync(
            user,
            userManager.Options.Tokens.PasswordResetTokenProvider,
            UserManager<ApplicationUser>.ResetPasswordTokenPurpose,
            token);
        if (!valid)
        {
            LogResetLinkRejected(logger, userId, "InvalidToken");
        }

        return valid;
    }

    public async Task<ResetPasswordResult> ResetPasswordAsync(
        Guid userId,
        string token,
        string newPassword,
        CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();

        var user = await userManager.FindByIdAsync(userId.ToString());
        if (user is null)
        {
            return ResetPasswordResult.LinkInvalid;
        }

        // Opening the link proves the user owns the inbox (Design Note 1.4-T1, decision 7). Set before the reset, so the
        // flag is saved in the same update as the new password hash and security stamp.
        user.EmailConfirmed = true;

        // Checks the token, then D2, then saves the hash and a new security stamp. The update is guarded by the user's
        // concurrency stamp: of two parallel resets with one link, the second save fails (ConcurrencyFailure).
        var result = await userManager.ResetPasswordAsync(user, token, newPassword);
        if (result.Succeeded)
        {
            return ResetPasswordResult.Reset;
        }

        // Nothing of this failed attempt may be saved by a later SaveChanges in the same request.
        dbContext.Entry(user).State = EntityState.Detached;

        var codes = string.Join(',', result.Errors.Select(error => error.Code));
        if (result.Errors.Any(e => e.Code.StartsWith("Password", StringComparison.Ordinal)))
        {
            return ResetPasswordResult.PasswordRejected;
        }

        if (result.Errors.Any(e => e.Code is nameof(IdentityErrorDescriber.InvalidToken) or nameof(IdentityErrorDescriber.ConcurrencyFailure)))
        {
            // Wrong, changed, expired, already used, or lost to a parallel reset: one answer for all. Only the user id is logged.
            LogResetLinkRejected(logger, userId, codes);
            return ResetPasswordResult.LinkInvalid;
        }

        // Anything else is a bug, not a user error.
        throw new InvalidOperationException($"Identity rejected the password reset: {codes}.");
    }

    public async Task<ChangePasswordResult> ChangePasswordAsync(
        Guid userId,
        string currentPassword,
        string newPassword,
        CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();

        var user = await userManager.FindByIdAsync(userId.ToString());
        if (user is null)
        {
            return ChangePasswordResult.UserNotFound;
        }

        // Checks the current password, then D2, then saves the hash and a new security stamp. The update is guarded by
        // the user's concurrency stamp: of two parallel changes, the second save fails (ConcurrencyFailure).
        var result = await userManager.ChangePasswordAsync(user, currentPassword, newPassword);
        if (result.Succeeded)
        {
            return ChangePasswordResult.Changed;
        }

        // Nothing of this failed attempt may be saved by a later SaveChanges in the same request.
        dbContext.Entry(user).State = EntityState.Detached;

        // PasswordMismatch also starts with "Password": it is checked first.
        if (result.Errors.Any(e => e.Code is nameof(IdentityErrorDescriber.PasswordMismatch) or nameof(IdentityErrorDescriber.ConcurrencyFailure)))
        {
            // A wrong current password, or a parallel change saved first: the password checked here is no longer current.
            return ChangePasswordResult.WrongCurrentPassword;
        }

        if (result.Errors.Any(e => e.Code.StartsWith("Password", StringComparison.Ordinal)))
        {
            return ChangePasswordResult.PasswordRejected;
        }

        // Anything else is a bug, not a user error. Only the codes: never a password.
        throw new InvalidOperationException(
            $"Identity rejected the password change: {string.Join(',', result.Errors.Select(error => error.Code))}.");
    }

    private CreateAccountResult ToFailure(IdentityResult identityResult)
    {
        if (identityResult.Errors.Any(e => DuplicateErrorCodes.Contains(e.Code)))
        {
            LogEmailTaken(logger);
            return CreateAccountResult.EmailTaken;
        }

        if (identityResult.Errors.Any(e => e.Code.StartsWith("Password", StringComparison.Ordinal)))
        {
            return CreateAccountResult.PasswordRejected;
        }

        // Anything else (e.g. an invalid email that passed our check) is a bug, not a user error.
        throw new InvalidOperationException(
            $"Identity rejected the user: {string.Join(", ", identityResult.Errors.Select(e => e.Code))}.");
    }

    private static bool IsUniqueViolation(DbUpdateException exception) =>
        exception.InnerException is SqlException sqlException && UniqueViolationErrorNumbers.Contains(sqlException.Number);

    // No email in the log: it is personal data. The count of such events is enough to notice abuse.
    [LoggerMessage(Level = LogLevel.Information, Message = "Sign-up rejected: the email already has an account.")]
    private static partial void LogEmailTaken(ILogger logger);

    [LoggerMessage(
        EventId = 2005,
        EventName = ResetLinkRejectedEventName,
        Level = LogLevel.Information,
        Message = "Password reset link rejected for user {UserId} ({ErrorCodes}).")]
    private static partial void LogResetLinkRejected(ILogger logger, Guid userId, string errorCodes);
}