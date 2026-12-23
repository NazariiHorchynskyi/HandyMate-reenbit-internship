using ServiceProvider.Application.Invoices;
using ServiceProvider.Infrastructure.Persistence;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Infrastructure.Tests.Persistence;

/// <summary>
/// The Job title and the company block of the Invoice read on SQL Server (Story 5.3, Design Note 5.3-T1), as the Estimate's
/// (4.1-T1): both are read live, so an edit of the Job and of the profile shows on an Invoice already made; another Provider's
/// Invoice is still a miss.
/// </summary>
public sealed partial class EstimateRepositoryTests
{
    [Fact]
    public async Task The_Invoice_read_has_the_Job_title_and_the_company_block_read_live_and_misses_for_another_Provider()
    {
        var (seed, invoiceId) = await ApprovedInvoiceAsync();
        var invoice = (await ReadInvoiceAsync(seed.Provider.Id, invoiceId))!;
        Assert.Equal("Fix kitchen sink", invoice.JobDescription);
        Assert.Equal(
            (FakeFileStorage.LinkPrefix + "logos/" + seed.LogoBlobName + "?sig=fake", "Acme Plumbing", "5552223333", "1 Shop Rd"),
            InvoiceCompany(invoice));

        await ChangeJobAsync(seed.Provider.Id, seed.JobId, job => job.Update("Replace the valve", job.Address));
        await using (var dbContext = await CreateContextAsync(seed.Provider.Id))
        {
            var provider = (await new ProviderRepository(dbContext).FindAsync(seed.Provider.Id, CancellationToken.None))!;
            provider.UpdateProfile("New Name", ["5553334444", "5555556666"], null, null);
            provider.RemoveLogo();
            Assert.True(await new ProviderRepository(dbContext).SaveChangesAsync(CancellationToken.None));
        }

        var changed = (await ReadInvoiceAsync(seed.Provider.Id, invoiceId))!;
        Assert.Equal("Replace the valve", changed.JobDescription);
        Assert.Equal((null, "New Name", "5553334444,5555556666", null), InvoiceCompany(changed));
        Assert.Equal((invoice.Number, invoice.Total, invoice.Version + 1), (changed.Number, changed.Total, changed.Version));
        Assert.Null(await ReadInvoiceAsync((await SeedAsync()).Provider.Id, invoiceId));
    }

    private static (string? LogoUrl, string? BusinessName, string Phones, string? Address) InvoiceCompany(InvoiceDetails invoice) =>
        (invoice.Company.LogoUrl, invoice.Company.BusinessName, string.Join(",", invoice.Company.Phones), invoice.Company.Address);
}