using Microsoft.AspNetCore.Identity;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

using ServiceProvider.Application.Auth;
using ServiceProvider.Domain.Providers;
using ServiceProvider.Infrastructure.Persistence;

namespace ServiceProvider.Infrastructure.Identity;

/// <summary>Creates the Identity user and its Provider in one database transaction, and checks credentials.</summary>
public sealed partial class AccountService(
    AppDbContext dbContext,
    UserManager<ApplicationUser> userManager,
    ILogger<AccountService> logger) : IAccountService
{
    // SQL Server errors for a duplicate key: 2601 (unique index), 2627 (unique or primary key constraint).
    private static readonly HashSet<int> UniqueViolationErrorNumbers = [2601, 2627];

    // A user and hash that are never stored: used only to spend the same hashing time for an unknown email.
    private static readonly ApplicationUser DummyUser = new();

    private static readonly Lazy<string> DummyPasswordHash = new(() =>
        new PasswordHasher<ApplicationUser>().HashPassword(DummyUser, Guid.NewGuid().ToString()));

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

    public async Task<AccountIds?> FindByCredentialsAsync(
        string email,
        string password,
        CancellationToken cancellationToken)
    {
        var user = await userManager.FindByEmailAsync(email);
        if (user is null)
        {
            // Hash the password anyway, so an unknown email takes as long as a wrong password (D6: no timing hint).
            userManager.PasswordHasher.VerifyHashedPassword(DummyUser, DummyPasswordHash.Value, password);
            return null;
        }

        // Also upgrades an old hash format when needed (Identity rehashes on success).
        if (!await userManager.CheckPasswordAsync(user, password))
        {
            return null;
        }

        var providerId = await FindProviderIdAsync(user.Id, cancellationToken);
        return providerId is { } id ? new AccountIds(user.Id, id) : null;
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
}