using System.Data.Common;

using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;

using ServiceProvider.Application.Estimates;
using ServiceProvider.Application.Invoices.ListInvoices;
using ServiceProvider.Application.Providers;
using ServiceProvider.Domain.Invoices;
using ServiceProvider.Infrastructure.Persistence;
using ServiceProvider.Tests.Shared;

using static ServiceProvider.Infrastructure.Tests.Persistence.DirectInvoiceTestData;

namespace ServiceProvider.Infrastructure.Tests.Persistence;

/// <summary>
/// The Invoices list on SQL Server (Story 5.5, Design Note 5.5-T1): every status, the order, the row content, the live Job title,
/// the isolation between Providers. Every test seeds rows of its own, so tests share the database.
/// </summary>
public sealed class InvoiceListReaderTests
{
    [Fact]
    public async Task The_list_of_a_Provider_with_no_Invoices_is_empty()
    {
        var seed = await SeedAsync();

        Assert.Empty(await ListInvoicesAsync(seed.ProviderId));
    }

    [Fact]
    public async Task The_list_has_every_status_with_the_row_content_and_a_null_address_when_there_is_none()
    {
        var seed = await SeedAsync();
        var (_, pending) = await CreateAsync(seed.ProviderId, seed.JobId, Valve, Labor);
        var rejected = await CreateOnNewJobAsync(seed, InvoiceStatus.Rejected);
        var paid = await CreateOnNewJobAsync(seed, InvoiceStatus.Paid);
        var canceled = await CreateOnNewJobAsync(seed, InvoiceStatus.Canceled);
        await using (var plain = await CreateContextAsync(currentProviderId: null))
        {
            await plain.Database.ExecuteSqlAsync($"UPDATE Invoices SET Address = NULL WHERE Id = {paid.Id}");
        }

        var rows = await ListInvoicesAsync(seed.ProviderId);

        Assert.Equal(4, rows.Count);
        var first = rows.Single(row => row.Id == pending.Id);
        Assert.Equal(
            ("I-0001", InvoiceStatus.Pending, 178.49m, seed.JobId, "Fix kitchen sink", "Test Customer", "12 Main St"),
            (first.Number, first.Status, first.Total, first.JobId, first.JobTitle, first.CustomerName, first.Address));
        Assert.Equal(
            [(rejected.Id, InvoiceStatus.Rejected), (paid.Id, InvoiceStatus.Paid), (canceled.Id, InvoiceStatus.Canceled)],
            rows.Where(row => row.Id != pending.Id).OrderBy(row => row.Number).Select(row => (row.Id, row.Status)));
        Assert.Null(rows.Single(row => row.Id == paid.Id).Address);
    }

    [Fact]
    public async Task The_list_is_by_the_day_made_newest_first_and_the_same_day_by_number_highest_first()
    {
        var seed = await SeedAsync();
        var (_, first) = await CreateAsync(seed.ProviderId, seed.JobId, Valve);
        var second = await CreateOnNewJobAsync(seed);
        var third = await CreateOnNewJobAsync(seed);
        await using (var plain = await CreateContextAsync(currentProviderId: null))
        {
            await plain.Database.ExecuteSqlAsync($"UPDATE Invoices SET CreatedOn = '2020-01-01' WHERE Id = {second.Id}");
            await plain.Database.ExecuteSqlAsync($"UPDATE Invoices SET CreatedOn = '2020-01-02' WHERE Id IN ({first.Id}, {third.Id})");
        }

        var rows = await ListInvoicesAsync(seed.ProviderId);

        Assert.Equal(["I-0003", "I-0001", "I-0002"], rows.Select(row => row.Number));
    }

    [Fact]
    public async Task A_number_with_more_than_four_digits_sorts_as_the_highest_one_of_its_day()
    {
        var seed = await SeedAsync();
        var (_, first) = await CreateAsync(seed.ProviderId, seed.JobId, Valve);
        var second = await CreateOnNewJobAsync(seed);
        var third = await CreateOnNewJobAsync(seed);
        await using (var plain = await CreateContextAsync(currentProviderId: null))
        {
            // The numbers I-1000, I-1001 and I-10000 sort as text as I-1000, I-10000, I-1001; by length first, I-10000 comes before both.
            await plain.Database.ExecuteSqlAsync($"UPDATE Invoices SET Number = 'I-1000' WHERE Id = {first.Id}");
            await plain.Database.ExecuteSqlAsync($"UPDATE Invoices SET Number = 'I-1001' WHERE Id = {second.Id}");
            await plain.Database.ExecuteSqlAsync($"UPDATE Invoices SET Number = 'I-10000' WHERE Id = {third.Id}");
        }

        var rows = await ListInvoicesAsync(seed.ProviderId);

        Assert.Equal(["I-10000", "I-1001", "I-1000"], rows.Select(row => row.Number));
    }

    [Fact]
    public async Task The_list_shows_the_Jobs_current_title_and_the_copied_Customer_name()
    {
        var seed = await SeedAsync();
        var (_, invoice) = await CreateAsync(seed.ProviderId, seed.JobId, Valve);
        await using (var plain = await CreateContextAsync(currentProviderId: null))
        {
            await plain.Database.ExecuteSqlAsync($"UPDATE Jobs SET Description = 'Renamed job' WHERE Id = {seed.JobId}");
            await plain.Database.ExecuteSqlAsync($"UPDATE Customers SET Name = 'Renamed Customer' WHERE Id = {seed.CustomerId}");
        }

        var row = Assert.Single(await ListInvoicesAsync(seed.ProviderId));

        Assert.Equal((invoice.Id, "Renamed job", "Test Customer"), (row.Id, row.JobTitle, row.CustomerName));
    }

    [Fact]
    public async Task The_address_is_the_copy_on_the_Invoice_not_the_Jobs_current_address()
    {
        var seed = await SeedAsync();
        await CreateAsync(seed.ProviderId, seed.JobId, Valve);
        await using (var plain = await CreateContextAsync(currentProviderId: null))
        {
            await plain.Database.ExecuteSqlAsync($"UPDATE Jobs SET Address = '99 New St' WHERE Id = {seed.JobId}");
        }

        var row = Assert.Single(await ListInvoicesAsync(seed.ProviderId));

        Assert.Equal("12 Main St", row.Address);
    }

    [Fact]
    public async Task The_list_is_one_SQL_query_that_never_reads_the_Line_items()
    {
        var seed = await SeedAsync();
        await CreateAsync(seed.ProviderId, seed.JobId, Valve, Labor);
        var commands = new CommandLog();
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseSqlServer(await SqlServerTestDatabase.GetConnectionStringAsync())
            .AddInterceptors(commands)
            .Options;
        await using var dbContext = new AppDbContext(options, new SignedInProvider(seed.ProviderId));

        var rows = await new InvoiceListReader(dbContext).ListAsync(CancellationToken.None);

        Assert.Single(rows);
        var sql = Assert.Single(commands.Texts);
        Assert.Contains("Invoices", sql, StringComparison.Ordinal);
        Assert.DoesNotContain("InvoiceLineItems", sql, StringComparison.Ordinal);
    }

    [Fact]
    public async Task An_Invoice_made_by_an_approval_and_a_direct_one_are_both_listed_with_their_stored_copies()
    {
        var seed = await SeedAsync();
        Assert.Equal(EstimateSaveResult.Saved, await CreateEstimateAsync(seed.ProviderId, seed.JobId));
        await using (var owned = await CreateContextAsync(seed.ProviderId))
        {
            var estimateId = await owned.Estimates.AsNoTracking().Where(estimate => estimate.JobId == seed.JobId).Select(estimate => estimate.Id).SingleAsync();
            await ApproveEstimateAsync(seed.ProviderId, estimateId);
        }

        var directJobId = await SaveJobAsync(seed.ProviderId, seed.CustomerId);
        var (_, direct) = await CreateAsync(seed.ProviderId, directJobId, Valve, Labor);

        var rows = await ListInvoicesAsync(seed.ProviderId);

        Assert.Equal(2, rows.Count);
        var approved = rows.Single(row => row.JobId == seed.JobId);
        Assert.Equal(
            ("Test Customer", "12 Main St", InvoiceStatus.Pending, 80.50m, "Fix kitchen sink"),
            (approved.CustomerName, approved.Address, approved.Status, approved.Total, approved.JobTitle));
        var made = rows.Single(row => row.Id == direct.Id);
        Assert.Equal(("Test Customer", "12 Main St", InvoiceStatus.Pending, 178.49m), (made.CustomerName, made.Address, made.Status, made.Total));
    }

    [Fact]
    public async Task The_list_never_has_another_Providers_Invoices_or_any_without_a_current_Provider()
    {
        var seed = await SeedAsync();
        var other = await SeedAsync();
        var (_, mine) = await CreateAsync(seed.ProviderId, seed.JobId, Valve);
        var (_, theirs) = await CreateAsync(other.ProviderId, other.JobId, Valve);

        Assert.Equal([mine.Id], (await ListInvoicesAsync(seed.ProviderId)).Select(row => row.Id));
        Assert.Equal([theirs.Id], (await ListInvoicesAsync(other.ProviderId)).Select(row => row.Id));
        Assert.Empty(await ListInvoicesAsync(currentProviderId: null));
    }

    private sealed class CommandLog : DbCommandInterceptor
    {
        public List<string> Texts { get; } = [];

        public override InterceptionResult<DbDataReader> ReaderExecuting(DbCommand command, CommandEventData eventData, InterceptionResult<DbDataReader> result)
        {
            Texts.Add(command.CommandText);
            return result;
        }

        public override ValueTask<InterceptionResult<DbDataReader>> ReaderExecutingAsync(
            DbCommand command, CommandEventData eventData, InterceptionResult<DbDataReader> result, CancellationToken cancellationToken = default)
        {
            Texts.Add(command.CommandText);
            return ValueTask.FromResult(result);
        }
    }

    private sealed record SignedInProvider(Guid Id) : ICurrentProvider
    {
        public Guid? ProviderId => Id;
    }

    private static async Task<IReadOnlyList<InvoiceListItem>> ListInvoicesAsync(Guid? currentProviderId)
    {
        await using var dbContext = await CreateContextAsync(currentProviderId);
        return await new InvoiceListReader(dbContext).ListAsync(CancellationToken.None);
    }

    // A new Job of the Seed's Customer with a direct Invoice; the status is set by SQL: the server makes only Pending ones until Stories 5.4, 5.10 and 5.11.
    private static async Task<Invoice> CreateOnNewJobAsync(Seed seed, InvoiceStatus status = InvoiceStatus.Pending)
    {
        var jobId = await SaveJobAsync(seed.ProviderId, seed.CustomerId);
        var (_, invoice) = await CreateAsync(seed.ProviderId, jobId, Valve);
        if (status != InvoiceStatus.Pending)
        {
            await using var plain = await CreateContextAsync(currentProviderId: null);
            // A Rejected Invoice needs its day and comment (CK_Invoices_Rejection).
            DateOnly? rejectedOn = status == InvoiceStatus.Rejected ? new DateOnly(2026, 12, 4) : null;
            string? comment = status == InvoiceStatus.Rejected ? "Too high" : null;
            await plain.Database.ExecuteSqlAsync($"UPDATE Invoices SET Status = {status.ToString()}, RejectedOn = {rejectedOn}, CustomerComment = {comment} WHERE Id = {invoice.Id}");
        }

        return invoice;
    }
}