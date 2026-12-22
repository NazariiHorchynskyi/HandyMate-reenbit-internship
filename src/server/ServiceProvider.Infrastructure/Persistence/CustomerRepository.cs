using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

using ServiceProvider.Application.Customers;
using ServiceProvider.Domain.Customers;
using ServiceProvider.Infrastructure.Persistence.Configurations;

namespace ServiceProvider.Infrastructure.Persistence;

/// <summary>
/// Adds, loads and saves Customers through <see cref="AppDbContext"/>. No explicit check of the current Provider here:
/// the <see cref="AppDbContext.ProviderIsolationFilter"/> query filter limits the load, and
/// <see cref="ProviderIsolationSaveChangesInterceptor"/> guards the save. The conflict handling is the same as in
/// <see cref="ProviderRepository"/>.
/// </summary>
internal sealed class CustomerRepository(AppDbContext dbContext) : ICustomerRepository
{
    public void Add(Customer customer) => dbContext.Customers.Add(customer);

    public Task<Customer?> FindAsync(Guid customerId, CancellationToken cancellationToken) =>
        dbContext.Customers.SingleOrDefaultAsync(c => c.Id == customerId, cancellationToken);

    public Task<bool> HasJobsAsync(Guid customerId, CancellationToken cancellationToken) =>
        dbContext.Jobs.AnyAsync(job => job.CustomerId == customerId, cancellationToken);

    // One DELETE with the isolation filter and the rules in its WHERE; the phones and Addresses go by the database's ON DELETE
    // CASCADE. It runs at once, past the save interceptor, so the filter alone keeps it to the current Provider.
    public async Task<bool> DeleteWithoutJobsAsync(Guid customerId, CancellationToken cancellationToken)
    {
        try
        {
            return await dbContext.Customers
                .Where(c => c.Id == customerId && c.ArchivedAt == null && !dbContext.Jobs.Any(job => job.CustomerId == c.Id))
                .ExecuteDeleteAsync(cancellationToken) > 0;
        }
        catch (SqlException exception) when (SaveFailure.IsForeignKeyViolation(exception, JobConfiguration.CustomerForeignKeyName))
        {
            // A Job was added at the same moment, after the statement looked for one: the key refused the delete.
            return false;
        }
    }

    public async Task<DuplicateCustomer?> FindOtherWithPhoneAsync(
        IReadOnlyList<string> numbers,
        Guid? exceptCustomerId,
        CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(numbers);

        if (numbers.Count == 0)
        {
            return null;
        }

        // Through the isolation filter: only the current Provider's Customers are seen.
        List<string> wanted = [.. numbers.Distinct()];
        var except = exceptCustomerId ?? Guid.Empty;

        var matches = await dbContext.Customers
            .AsNoTracking()
            .Where(c => c.Id != except && c.Phones.Any(phone => wanted.Contains(phone.Number)))
            .Select(c => new
            {
                c.Id,
                c.Name,
                Matching = c.Phones.Where(phone => wanted.Contains(phone.Number)).Select(phone => phone.Number).ToList(),
            })
            .ToListAsync(cancellationToken);

        // The earliest number of the request wins, then the lowest name, then the lowest id: the same request always
        // names the same Customer.
        return matches
            .Select(match => new
            {
                match.Id,
                match.Name,
                Rank = match.Matching.Min(number => wanted.IndexOf(number)),
            })
            .OrderBy(match => match.Rank)
            .ThenBy(match => match.Name, StringComparer.Ordinal)
            .ThenBy(match => match.Id)
            .Select(match => new DuplicateCustomer(match.Id, match.Name))
            .FirstOrDefault();
    }

    public async Task<bool> SaveChangesAsync(CancellationToken cancellationToken)
    {
        try
        {
            await dbContext.SaveChangesAsync(cancellationToken);
            return true;
        }
        catch (DbUpdateConcurrencyException)
        {
            // The UPDATE matched no row: the Version (a concurrency token) changed after the load.
            ForgetLoaded();
            return false;
        }
        catch (DbUpdateException) when (!cancellationToken.IsCancellationRequested)
        {
            // The same race can fail another command first: two saves that both add a phone or an Address at a Position
            // the loaded Customer did not have yet both INSERT the same (CustomerId, Position) key, and the second one
            // breaks the primary key before its Customer UPDATE runs. Nothing is saved (the save is one transaction); it
            // is a conflict only when another save did change the Customer.
            if (!await IsChangedElsewhereAsync(cancellationToken))
            {
                throw;
            }

            ForgetLoaded();
            return false;
        }
    }

    private async Task<bool> IsChangedElsewhereAsync(CancellationToken cancellationToken)
    {
        foreach (var entry in dbContext.ChangeTracker.Entries<Customer>().Where(e => e.State == EntityState.Modified))
        {
            var loadedVersion = entry.Property(c => c.Version).OriginalValue;
            var savedVersion = await dbContext.Customers
                .AsNoTracking()
                .Where(c => c.Id == entry.Entity.Id)
                .Select(c => (int?)c.Version)
                .SingleOrDefaultAsync(cancellationToken);

            if (savedVersion != loadedVersion)
            {
                return true;
            }
        }

        return false;
    }

    // The tracked Customer is out of date: forget it, so the next load reads the row as it is now instead of returning
    // the tracked copy.
    private void ForgetLoaded() => dbContext.ChangeTracker.Clear();
}