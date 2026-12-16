using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

using ServiceProvider.Application.Estimates;
using ServiceProvider.Application.Invoices;
using ServiceProvider.Domain.Invoices;
using ServiceProvider.Infrastructure.Persistence;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Infrastructure.Tests.Persistence;

/// <summary>
/// The Invoice link on SQL Server (Story 5.3, Design Note 5.3-T1), as the Estimate's (4.6-T1): the token and its time are stored
/// and read back as the full link while it works; the token is unique and case-sensitive; a double tap keeps one token; another
/// save that raised the Invoice's version between the load and the save makes Generate lose (decision 3).
/// </summary>
public sealed partial class EstimateRepositoryTests
{
    [Fact]
    public async Task An_Invoice_link_is_stored_and_read_back_as_the_full_link_while_it_works_and_the_time_stays_after()
    {
        var (seed, invoiceId) = await ApprovedInvoiceAsync();
        var before = (await ReadInvoiceAsync(seed.Provider.Id, invoiceId))!;
        Assert.Equal((null, null), (before.Link, before.LinkExpiresAt));
        var now = new DateTimeOffset(2026, 12, 8, 15, 0, 0, TimeSpan.Zero).AddTicks(1234567);

        var (save, token, expiresAt) = await GenerateInvoiceLinkAsync(seed.Provider.Id, invoiceId, now);

        Assert.Equal(InvoiceSaveResult.Saved, save);
        Assert.Matches("^[A-Za-z0-9_-]{22}$", token);
        Assert.Equal(now.AddDays(7), expiresAt);
        var working = (await ReadInvoiceAtAsync(seed.Provider.Id, invoiceId, now.AddDays(7).AddTicks(-1)))!;
        var expired = (await ReadInvoiceAtAsync(seed.Provider.Id, invoiceId, now.AddDays(7)))!;
        Assert.Equal(($"{BaseUrl}/i/{token}", now.AddDays(7)), (working.Link, working.LinkExpiresAt));
        Assert.Equal((null, now.AddDays(7)), (expired.Link, expired.LinkExpiresAt));
        Assert.Equal(("I-0001", InvoiceStatus.Pending, 0), (working.Number, working.Status, working.Version));
    }

    [Fact]
    public async Task The_Invoice_read_at_a_given_moment_decides_the_link_by_that_moment_and_not_by_the_clock()
    {
        var (seed, invoiceId) = await ApprovedInvoiceAsync();
        var (_, token, expiresAt) = await GenerateInvoiceLinkAsync(seed.Provider.Id, invoiceId, DateTimeOffset.UtcNow);
        await using var dbContext = await CreateContextAsync(seed.Provider.Id);
        var reader = new InvoiceReader(dbContext, new FakeFileStorage(), LinkBuilder, new FixedTimeProvider(expiresAt!.Value));

        var beforeExpiry = (await reader.GetAsync(invoiceId, expiresAt.Value.AddTicks(-1), CancellationToken.None))!;
        var byTheClock = (await reader.GetAsync(invoiceId, CancellationToken.None))!;

        Assert.Equal($"{BaseUrl}/i/{token}", beforeExpiry.Link);
        Assert.Null(byTheClock.Link);
    }

    [Fact]
    public async Task Two_Invoices_cannot_share_a_token_but_tokens_that_differ_only_in_case_are_two_tokens()
    {
        var (seed, first) = await ApprovedInvoiceAsync();
        var (_, second) = await ApprovedInvoiceAsync();
        var (_, token, _) = await GenerateInvoiceLinkAsync(seed.Provider.Id, first, DateTimeOffset.UtcNow);
        await using var dbContext = await CreateContextAsync(currentProviderId: null);

        var exception = await Assert.ThrowsAsync<SqlException>(() =>
            dbContext.Database.ExecuteSqlAsync($"UPDATE Invoices SET LinkToken = {token} WHERE Id = {second}"));
        var lower = $"abcdefghijklmnopqrst{Guid.NewGuid():N}"[..22];
        var upper = lower.ToUpperInvariant();
        await dbContext.Database.ExecuteSqlAsync($"UPDATE Invoices SET LinkToken = {lower} WHERE Id = {first}");
        await dbContext.Database.ExecuteSqlAsync($"UPDATE Invoices SET LinkToken = {upper} WHERE Id = {second}");

        Assert.Contains("IX_Invoices_LinkToken", exception.Message, StringComparison.Ordinal);
        var found = await dbContext.Database
            .SqlQuery<Guid>($"SELECT Id AS [Value] FROM Invoices WHERE LinkToken = {upper}")
            .ToListAsync();
        Assert.Equal([second], found);
    }

    [Fact]
    public async Task Two_first_Invoice_Generates_read_at_the_same_time_keep_one_token()
    {
        var (seed, invoiceId) = await ApprovedInvoiceAsync();
        await using var firstContext = await CreateContextAsync(seed.Provider.Id);
        await using var secondContext = await CreateContextAsync(seed.Provider.Id);
        var firstRepository = new InvoiceRepository(firstContext);
        var secondRepository = new InvoiceRepository(secondContext);
        var first = (await firstRepository.FindAsync(invoiceId, CancellationToken.None))!;
        var second = (await secondRepository.FindAsync(invoiceId, CancellationToken.None))!;
        first.GenerateLink(DateTimeOffset.UtcNow);
        second.GenerateLink(DateTimeOffset.UtcNow);

        Assert.Equal(InvoiceSaveResult.Saved, await firstRepository.SaveChangesAsync(CancellationToken.None));
        Assert.Equal(InvoiceSaveResult.ChangedElsewhere, await secondRepository.SaveChangesAsync(CancellationToken.None));

        Assert.Empty(secondContext.ChangeTracker.Entries());
        var read = (await ReadInvoiceAsync(seed.Provider.Id, invoiceId))!;
        Assert.Equal(($"{BaseUrl}/i/{first.LinkToken}", 0), (read.Link, read.Version));
    }

    // Decision 3: Edit and the status changes of an Invoice come later (5.7, 5.5), so the other save raises the version with SQL.
    [Fact]
    public async Task A_save_that_raised_the_Invoice_version_between_the_load_and_the_save_makes_Generate_changed_elsewhere()
    {
        var (seed, invoiceId) = await ApprovedInvoiceAsync();
        await using var dbContext = await CreateContextAsync(seed.Provider.Id);
        var repository = new InvoiceRepository(dbContext);
        var stale = (await repository.FindAsync(invoiceId, CancellationToken.None))!;
        await using (var other = await CreateContextAsync(currentProviderId: null))
        {
            await other.Database.ExecuteSqlAsync($"UPDATE Invoices SET Version = Version + 1 WHERE Id = {invoiceId}");
        }

        stale.GenerateLink(DateTimeOffset.UtcNow);

        Assert.Equal(InvoiceSaveResult.ChangedElsewhere, await repository.SaveChangesAsync(CancellationToken.None));
        Assert.Empty(dbContext.ChangeTracker.Entries());
        var read = (await ReadInvoiceAsync(seed.Provider.Id, invoiceId))!;
        Assert.Equal((null, null, 1), (read.Link, read.LinkExpiresAt, read.Version));
    }

    [Fact]
    public async Task The_Invoice_is_found_tracked_with_its_Line_items_and_not_for_another_Provider()
    {
        var (seed, invoiceId) = await ApprovedInvoiceAsync();
        var other = await SeedAsync();

        await using (var dbContext = await CreateContextAsync(seed.Provider.Id))
        {
            var found = (await new InvoiceRepository(dbContext).FindAsync(invoiceId, CancellationToken.None))!;

            Assert.Equal(["Valve"], found.Items.Select(item => item.Name));
            Assert.Contains(found, dbContext.ChangeTracker.Entries<Invoice>().Select(entry => entry.Entity));
        }

        await using var otherContext = await CreateContextAsync(other.Provider.Id);
        Assert.Null(await new InvoiceRepository(otherContext).FindAsync(invoiceId, CancellationToken.None));
    }

    // A new Provider whose Draft (one Valve) the Customer approved from its link: the Pending Invoice I-0001.
    private static async Task<(Seed Seed, Guid InvoiceId)> ApprovedInvoiceAsync()
    {
        var (seed, _, token) = await LinkedDraftAsync();
        await using (var approval = await PrepareApprovalAsync(token))
        {
            Assert.Equal(EstimateSaveResult.Saved, await approval.SaveAsync());
        }

        return (seed, (await ReadJobAsync(seed.Provider.Id, seed.JobId))!.Invoice!.Id);
    }

    private static async Task<(InvoiceSaveResult Save, string Token, DateTimeOffset? ExpiresAt)> GenerateInvoiceLinkAsync(
        Guid providerId, Guid invoiceId, DateTimeOffset now)
    {
        await using var dbContext = await CreateContextAsync(providerId);
        var repository = new InvoiceRepository(dbContext);
        var invoice = (await repository.FindAsync(invoiceId, CancellationToken.None))!;
        invoice.GenerateLink(now);
        return (await repository.SaveChangesAsync(CancellationToken.None), invoice.LinkToken!, invoice.LinkExpiresAt);
    }

    private static async Task<InvoiceDetails?> ReadInvoiceAtAsync(Guid providerId, Guid invoiceId, DateTimeOffset asOf)
    {
        await using var dbContext = await CreateContextAsync(providerId);
        return await new InvoiceReader(dbContext, new FakeFileStorage(), LinkBuilder, TimeProvider.System).GetAsync(invoiceId, asOf, CancellationToken.None);
    }
}