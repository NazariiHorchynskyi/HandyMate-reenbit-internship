using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

namespace ServiceProvider.Infrastructure.Persistence;

/// <summary>Reads a failed save (a unique key violation, a foreign key violation, a deadlock victim), for the repositories that tell a lost save from a real error.</summary>
internal static class SaveFailure
{
    // SQL Server error numbers of a duplicate key in a unique index and in a unique constraint.
    private const int UniqueIndexViolation = 2601;
    private const int UniqueConstraintViolation = 2627;

    // SQL Server error number of a transaction chosen as the deadlock victim: it was rolled back, so nothing was saved.
    private const int DeadlockVictim = 1205;

    // SQL Server error number of a statement that breaks a constraint: a foreign key (or a CHECK, told apart by the name).
    private const int ConstraintViolation = 547;

    /// <summary>The message of a unique key violation (it names the index), or null for any other database error.</summary>
    internal static string? DuplicateIndexOf(DbUpdateException exception)
    {
        ArgumentNullException.ThrowIfNull(exception);

        return exception.InnerException is SqlException { Number: UniqueIndexViolation or UniqueConstraintViolation } sqlException
            ? sqlException.Message
            : null;
    }

    /// <summary>
    /// Whether the save broke the foreign key <paramref name="constraintName"/>, which the message names. EF Core wraps the
    /// <see cref="SqlException"/> of a save in a <see cref="DbUpdateException"/>; an <c>ExecuteDelete</c> throws it as it is.
    /// </summary>
    internal static bool IsForeignKeyViolation(Exception exception, string constraintName)
    {
        ArgumentNullException.ThrowIfNull(exception);

        var failure = exception is DbUpdateException ? exception.InnerException : exception;
        return failure is SqlException { Number: ConstraintViolation } sqlException
            && sqlException.Message.Contains(constraintName, StringComparison.Ordinal);
    }

    /// <summary>
    /// Whether the save was rolled back as the victim of a deadlock with another save, which is a lost save, not a server error. A
    /// deadlock is a transient error, so EF Core wraps it, also for an <c>ExecuteUpdate</c>, in an <see cref="InvalidOperationException"/>
    /// that suggests <c>EnableRetryOnFailure</c>: catch <see cref="Exception"/>, as a <c>catch (DbUpdateException)</c> never sees it.
    /// </summary>
    internal static bool IsDeadlockVictim(Exception exception)
    {
        ArgumentNullException.ThrowIfNull(exception);

        for (var failure = exception; failure is not null; failure = failure.InnerException)
        {
            if (failure is SqlException { Number: DeadlockVictim })
            {
                return true;
            }
        }

        return false;
    }
}