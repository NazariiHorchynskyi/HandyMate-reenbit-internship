using Microsoft.EntityFrameworkCore;

using ServiceProvider.Application.Invoices;
using ServiceProvider.Application.Invoices.PublicInvoices;
using ServiceProvider.Domain.CatalogItems;
using ServiceProvider.Domain.Estimates;
using ServiceProvider.Domain.Invoices;
using ServiceProvider.Infrastructure.Persistence;
using ServiceProvider.Tests.Shared;

using static ServiceProvider.Infrastructure.Tests.Persistence.DirectInvoiceTestData;

namespace ServiceProvider.Infrastructure.Tests.Persistence;

/// <summary>The token lookup of the Invoice's Customer link on SQL Server (Story 5.9, Design Note 5.9-T1): no current Provider, exact match, live Job title and company block, the copied For card, the answer.</summary>
public sealed class PublicInvoiceReaderTests
{
    [Fact]
    public async Task The_public_read_finds_the_Invoice_by_its_token_with_no_current_Provider_and_gives_the_Customer_view()
    {
        var (_, invoice, token) = await LinkedInvoiceAsync(Valve, Labor);

        var record = (await PublicReadAsync(token))!;

        Assert.Equal((InvoiceStatus.Pending, "I-0001", "Fix kitchen sink", 0), (record.Status, record.View.Number, record.View.JobTitle, record.View.Version));
        Assert.Equal(("Test Customer", "5552345678", "12 Main St"), (record.View.CustomerName, record.View.CustomerPhone, record.View.Address));
        Assert.Equal(["Valve", "Labor"], record.View.Items.Select(item => item.Name));
        Assert.Equal([true, false], record.View.Items.Select(item => item.Taxable));
        Assert.Equal((CatalogItemType.Material, 45m, 2), (record.View.Items[0].Type, record.View.Items[0].UnitPrice, record.View.Items[0].Quantity));
        Assert.Equal((170.5m, 7.99m, 178.49m, "Sales tax", 8.875m), (record.View.Subtotal, record.View.Tax, record.View.Total, record.View.TaxName, record.View.TaxRate));
        Assert.Equal(invoice.CreatedOn, record.View.CreatedOn);
        Assert.Equal((null, null, null, null), (record.View.PaidOn, record.View.PaymentMethod, record.View.RejectedOn, record.View.CustomerComment));
        Assert.NotNull(record.LinkExpiresAt);

        var state = (await PublicStateAsync(token))!;
        Assert.Equal(new PublicInvoiceState(InvoiceStatus.Pending, record.LinkExpiresAt, 0), state);
    }

    [Fact]
    public async Task The_public_read_gives_the_live_company_block_and_a_renamed_Job_without_a_new_version()
    {
        var (seed, _, token) = await LinkedInvoiceAsync();
        await using (var dbContext = await CreateContextAsync(currentProviderId: null))
        {
            await dbContext.Database.ExecuteSqlAsync($"UPDATE Jobs SET Description = 'Renamed job' WHERE Id = {seed.JobId}");
            await dbContext.Database.ExecuteSqlAsync($"UPDATE Providers SET BusinessName = 'Acme Plumbing', Address = '1 Shop Rd', LogoBlobName = 'p/logo.png' WHERE Id = {seed.ProviderId}");
        }

        var record = (await PublicReadAsync(token))!;

        Assert.Equal(("Renamed job", 0), (record.View.JobTitle, record.View.Version));
        Assert.Equal(("Acme Plumbing", "1 Shop Rd"), (record.View.Company.BusinessName, record.View.Company.Address));
        Assert.StartsWith(FakeFileStorage.LinkPrefix, record.View.Company.LogoUrl, StringComparison.Ordinal);
    }

    [Fact]
    public async Task The_public_read_and_the_version_poll_return_the_stored_version()
    {
        var (_, invoice, token) = await LinkedInvoiceAsync();
        await ExecuteAsync($"UPDATE Invoices SET Version = 5 WHERE Id = {invoice.Id}");

        Assert.Equal(5, (await PublicReadAsync(token))!.View.Version);
        Assert.Equal(5, (await PublicStateAsync(token))!.Version);
    }

    [Fact]
    public async Task The_public_read_misses_an_unknown_token_and_one_that_differs_in_case_and_a_deleted_Invoice()
    {
        var (_, invoice, token) = await LinkedInvoiceAsync();
        var swapped = new string([.. token.Select(character => char.IsAsciiLetterLower(character) ? char.ToUpperInvariant(character) : char.ToLowerInvariant(character))]);

        Assert.Null(await PublicReadAsync(swapped));
        Assert.Null(await PublicStateAsync(swapped));
        Assert.Null(await PublicReadAsync(DocumentLinkToken.New()));

        await ExecuteAsync($"DELETE FROM InvoiceLineItems WHERE InvoiceId = {invoice.Id}");
        await ExecuteAsync($"DELETE FROM Invoices WHERE Id = {invoice.Id}");

        Assert.Null(await PublicReadAsync(token));
        Assert.Null(await PublicStateAsync(token));
    }

    [Fact]
    public async Task The_comment_is_read_only_while_RejectedOn_is_set()
    {
        var (_, invoice, token) = await LinkedInvoiceAsync();
        await ExecuteAsync($"UPDATE Invoices SET Status = 'Rejected', RejectedOn = '2026-12-04', CustomerComment = 'Too high' WHERE Id = {invoice.Id}");

        var rejected = (await PublicReadAsync(token))!;

        Assert.Equal((InvoiceStatus.Rejected, new DateOnly(2026, 12, 4), "Too high"), (rejected.Status, rejected.View.RejectedOn, rejected.View.CustomerComment));

        // A revise clears RejectedOn and keeps the comment.
        await ExecuteAsync($"UPDATE Invoices SET Status = 'Pending', RejectedOn = NULL WHERE Id = {invoice.Id}");

        var revised = (await PublicReadAsync(token))!;

        Assert.Equal((InvoiceStatus.Pending, null, null), (revised.Status, revised.View.RejectedOn, revised.View.CustomerComment));
    }

    [Fact]
    public async Task A_Paid_Invoice_gives_its_paid_day_and_how_it_was_paid()
    {
        var (_, invoice, token) = await LinkedInvoiceAsync();
        await ExecuteAsync($"UPDATE Invoices SET Status = 'Paid', PaidOn = '2026-12-03', PaymentMethod = 'Cash' WHERE Id = {invoice.Id}");

        var record = (await PublicReadAsync(token))!;

        Assert.Equal((InvoiceStatus.Paid, new DateOnly(2026, 12, 3), PaymentMethod.Cash), (record.Status, record.View.PaidOn, record.View.PaymentMethod));
    }

    [Fact]
    public async Task The_public_read_gives_the_Line_items_by_Position_not_by_id_or_insert_order()
    {
        var (_, invoice, token) = await LinkedInvoiceAsync(Valve, Labor, Valve with { Name = "Pipe" });
        await ExecuteAsync($"UPDATE InvoiceLineItems SET Position = 2 - Position WHERE InvoiceId = {invoice.Id}");

        var record = (await PublicReadAsync(token))!;

        Assert.Equal(["Pipe", "Labor", "Valve"], record.View.Items.Select(item => item.Name));
    }

    [Fact]
    public async Task The_public_read_gives_only_the_Invoice_of_the_token_not_another_Providers()
    {
        var (_, _, firstToken) = await LinkedInvoiceAsync(Valve);
        await LinkedInvoiceAsync(Labor);

        var record = (await PublicReadAsync(firstToken))!;

        Assert.Equal(["Valve"], record.View.Items.Select(item => item.Name));
    }

    private static async Task<(Seed Seed, Invoice Invoice, string Token)> LinkedInvoiceAsync(params EstimateLineItemInput[] items)
    {
        var seed = await SeedAsync();
        var (_, invoice) = await CreateAsync(seed.ProviderId, seed.JobId, items);
        await using var dbContext = await CreateContextAsync(seed.ProviderId);
        var repository = new InvoiceRepository(dbContext);
        var tracked = (await repository.FindAsync(invoice.Id, CancellationToken.None))!;
        tracked.GenerateLink(DateTimeOffset.UtcNow);
        Assert.Equal(InvoiceSaveResult.Saved, await repository.SaveChangesAsync(CancellationToken.None));
        return (seed, invoice, tracked.LinkToken!);
    }

    private static async Task ExecuteAsync(FormattableString sql)
    {
        await using var dbContext = await CreateContextAsync(currentProviderId: null);
        await dbContext.Database.ExecuteSqlAsync(sql);
    }

    private static async Task<PublicInvoiceRecord?> PublicReadAsync(string token)
    {
        await using var dbContext = await CreateContextAsync(currentProviderId: null);
        return await new PublicInvoiceReader(dbContext, new FakeFileStorage()).FindAsync(token, CancellationToken.None);
    }

    private static async Task<PublicInvoiceState?> PublicStateAsync(string token)
    {
        await using var dbContext = await CreateContextAsync(currentProviderId: null);
        return await new PublicInvoiceReader(dbContext, new FakeFileStorage()).FindStateAsync(token, CancellationToken.None);
    }
}