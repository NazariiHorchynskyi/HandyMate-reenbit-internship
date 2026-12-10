using ServiceProvider.Application.Estimates;
using ServiceProvider.Application.Invoices.ListInvoices;
using ServiceProvider.Domain.Invoices;
using ServiceProvider.Infrastructure.Persistence;

namespace ServiceProvider.Infrastructure.Tests.Persistence;

/// <summary>The Invoices list (Story 5.5, Design Note 5.5-T1) with an Invoice made by an approval: it sits in this class for the approval helpers.</summary>
public sealed partial class EstimateRepositoryTests
{
    [Fact]
    public async Task The_Invoices_list_has_the_Invoice_made_by_an_approval_and_a_direct_one_with_their_stored_copies()
    {
        var seed = await SeedAsync();
        var (_, estimate) = await CreateAsync(seed.Provider.Id, seed.JobId, Valve, Labor);
        var (_, token, _) = await GenerateAsync(seed.Provider.Id, estimate.Id, DateTimeOffset.UtcNow);
        await using (var approval = await PrepareApprovalAsync(token))
        {
            Assert.Equal(EstimateSaveResult.Saved, await approval.SaveAsync());
        }

        var directJobId = await SaveJobAsync(seed.Provider.Id, seed.CustomerId);
        var direct = await CreateDirectInvoiceAsync(seed.Provider.Id, directJobId);

        var rows = await ListInvoicesAsync(seed.Provider.Id);

        Assert.Equal(2, rows.Count);
        var approved = rows.Single(row => row.JobId == seed.JobId);
        Assert.Equal(
            ("Test Customer", "12 Main St", InvoiceStatus.Pending, 178.49m, "Fix kitchen sink"),
            (approved.CustomerName, approved.Address, approved.Status, approved.Total, approved.JobTitle));
        var made = rows.Single(row => row.Id == direct.Id);
        Assert.Equal(("Test Customer", "12 Main St", InvoiceStatus.Pending), (made.CustomerName, made.Address, made.Status));
    }

    private static async Task<IReadOnlyList<InvoiceListItem>> ListInvoicesAsync(Guid providerId)
    {
        await using var dbContext = await CreateContextAsync(providerId);
        return await new InvoiceListReader(dbContext).ListAsync(CancellationToken.None);
    }

    private static async Task<Invoice> CreateDirectInvoiceAsync(Guid providerId, Guid jobId)
    {
        var (result, invoice) = await DirectInvoiceTestData.CreateAsync(providerId, jobId, Labor);
        Assert.Equal(Application.Invoices.InvoiceSaveResult.Saved, result);
        return invoice;
    }
}