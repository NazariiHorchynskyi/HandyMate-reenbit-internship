using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

using ServiceProvider.Application.Providers;
using ServiceProvider.Domain.CatalogItems;
using ServiceProvider.Domain.Customers;
using ServiceProvider.Domain.Estimates;
using ServiceProvider.Domain.Invoices;
using ServiceProvider.Domain.Jobs;
using ServiceProvider.Domain.Providers;
using ServiceProvider.Infrastructure.Client;
using ServiceProvider.Infrastructure.Identity;
using ServiceProvider.Infrastructure.Persistence;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Infrastructure.Tests.Persistence;

/// <summary>
/// Rows and reads for the tests of the Invoice made directly in a Job (Story 5.2): a Provider with a Customer and a Job, each test
/// with rows of its own, because the test database is shared.
/// </summary>
internal static class DirectInvoiceTestData
{
    private const string Chicago = "America/Chicago";

    internal static readonly EstimateLineItemInput Valve = new("Valve", 45m, CatalogItemType.Material, TaxStatus.Taxable, 2);
    internal static readonly EstimateLineItemInput Labor = new("Labor", 80.5m, CatalogItemType.Service, TaxStatus.NotTaxable, 1);

    internal static async Task<AppDbContext> CreateContextAsync(Guid? currentProviderId)
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseSqlServer(await SqlServerTestDatabase.GetConnectionStringAsync())
            .Options;
        ICurrentProvider currentProvider = currentProviderId is { } id ? new SignedIn(id) : NoCurrentProvider.Instance;
        return new AppDbContext(options, currentProvider);
    }

    /// <summary>A new user with a Provider (tax 8.875%), a Customer with two phones and a Job.</summary>
    internal static async Task<Seed> SeedAsync()
    {
        await using var dbContext = await CreateContextAsync(currentProviderId: null);
        var email = $"invoices.{Guid.NewGuid():N}@example.com";
        var user = new ApplicationUser
        {
            UserName = email,
            NormalizedUserName = email.ToUpperInvariant(),
            Email = email,
            NormalizedEmail = email.ToUpperInvariant(),
        };
        var provider = Provider.Create(user.Id, DateTimeOffset.UtcNow, Chicago);
        provider.UpdateTaxAndTimeZone(TaxSettings.Create("Sales tax", 8.875m), Chicago);
        dbContext.Users.Add(user);
        dbContext.Providers.Add(provider);
        await dbContext.SaveChangesAsync();

        await using var owned = await CreateContextAsync(provider.Id);
        var customer = Customer.Create(
            provider.Id,
            DateTimeOffset.UtcNow,
            "Test Customer",
            "customer@example.com",
            ["5552345678", "5553456789"],
            [new CustomerAddressInput("12 Main St", CustomerAddressLabel.Home)],
            null,
            null,
            null);
        owned.Customers.Add(customer);
        await owned.SaveChangesAsync();
        return new Seed(provider.Id, customer.Id, await SaveJobAsync(provider.Id, customer.Id));
    }

    internal static async Task<Guid> SaveJobAsync(Guid providerId, Guid customerId)
    {
        await using var dbContext = await CreateContextAsync(providerId);
        var tomorrow = DateOnly.FromDateTime(JobRules.NowIn(DateTimeOffset.UtcNow, Chicago)).AddDays(1);
        var job = Job.Create(
            providerId,
            customerId,
            DateTimeOffset.UtcNow,
            Chicago,
            "12 Main St",
            "Fix kitchen sink",
            [new VisitInput(tomorrow, new TimeOnly(9, 0), new TimeOnly(10, 0), "Fix the leak")]);
        new JobRepository(dbContext).Add(job);
        await dbContext.SaveChangesAsync();
        return job.Id;
    }

    /// <summary>Reads the Provider, the Job and the Customer into one context and adds the Invoice, without saving.</summary>
    internal static async Task<Prepared> PrepareAsync(Guid providerId, Guid jobId, params EstimateLineItemInput[] items)
    {
        var dbContext = await CreateContextAsync(providerId);
        var repository = new InvoiceRepository(dbContext);
        var provider = (await new ProviderRepository(dbContext).FindAsync(providerId, CancellationToken.None))!;
        var job = (await new JobRepository(dbContext).FindAsync(jobId, CancellationToken.None))!;
        var customer = (await new CustomerRepository(dbContext).FindAsync(job.CustomerId, CancellationToken.None))!;
        repository.Add(Invoice.Create(provider, job, customer, DateTimeOffset.UtcNow, items.Length == 0 ? [Valve] : items));
        return new Prepared(dbContext, repository);
    }

    internal static async Task<(Application.Invoices.InvoiceSaveResult Result, Invoice Invoice)> CreateAsync(Guid providerId, Guid jobId, params EstimateLineItemInput[] items)
    {
        await using var dbContext = await CreateContextAsync(providerId);
        var repository = new InvoiceRepository(dbContext);
        var provider = (await new ProviderRepository(dbContext).FindAsync(providerId, CancellationToken.None))!;
        var job = (await new JobRepository(dbContext).FindAsync(jobId, CancellationToken.None))!;
        var customer = (await new CustomerRepository(dbContext).FindAsync(job.CustomerId, CancellationToken.None))!;
        var invoice = Invoice.Create(provider, job, customer, DateTimeOffset.UtcNow, items.Length == 0 ? [Valve] : items);
        repository.Add(invoice);
        return (await repository.SaveChangesAsync(CancellationToken.None), invoice);
    }

    /// <summary>Makes and saves the Estimate of the Job, as the Estimate repository does.</summary>
    internal static async Task<Application.Estimates.EstimateSaveResult> CreateEstimateAsync(Guid providerId, Guid jobId)
    {
        await using var dbContext = await CreateContextAsync(providerId);
        var repository = new EstimateRepository(dbContext);
        var provider = (await new ProviderRepository(dbContext).FindAsync(providerId, CancellationToken.None))!;
        var job = (await new JobRepository(dbContext).FindAsync(jobId, CancellationToken.None))!;
        var customer = (await new CustomerRepository(dbContext).FindAsync(job.CustomerId, CancellationToken.None))!;
        repository.Add(Estimate.Create(provider, job, customer, DateTimeOffset.UtcNow, [Labor]));
        return await repository.SaveChangesAsync(CancellationToken.None);
    }

    /// <summary>Makes the Estimate's link and approves it as the Customer does, saving the answer, its event and the Invoice (Story 5.1) in one save.</summary>
    internal static async Task ApproveEstimateAsync(Guid providerId, Guid estimateId)
    {
        var approvedAt = DateTimeOffset.UtcNow;
        string token;
        await using (var owned = await CreateContextAsync(providerId))
        {
            var repository = new EstimateRepository(owned);
            var stored = (await repository.FindAsync(estimateId, CancellationToken.None))!;
            stored.GenerateLink(approvedAt);
            Assert.Equal(Application.Estimates.EstimateSaveResult.Saved, await repository.SaveChangesAsync(CancellationToken.None));
            token = stored.LinkToken!;
        }

        await using var anonymous = await CreateContextAsync(currentProviderId: null);
        var publicRepository = new PublicEstimateRepository(anonymous);
        var target = (await publicRepository.FindByTokenAsync(token, CancellationToken.None))!;
        var source = (await publicRepository.FindInvoiceSourceAsync(target.Estimate, CancellationToken.None))!;
        publicRepository.AddEvent(target.Estimate.Approve(approvedAt, target.TimeZoneId, target.Details));
        publicRepository.AddInvoice(Invoice.CreateFromEstimate(source.Provider, source.Job, target.Estimate, approvedAt));
        Assert.Equal(Application.Estimates.EstimateSaveResult.Saved, await publicRepository.SaveChangesAsync(CancellationToken.None));
    }

    internal static async Task<Provider> LoadProviderAsync(Guid providerId)
    {
        await using var dbContext = await CreateContextAsync(providerId);
        return await dbContext.Providers.AsNoTracking().SingleAsync(provider => provider.Id == providerId);
    }

    internal static async Task<Job> LoadJobAsync(Guid providerId, Guid jobId)
    {
        await using var dbContext = await CreateContextAsync(providerId);
        return await dbContext.Jobs.AsNoTracking().SingleAsync(job => job.Id == jobId);
    }

    internal static readonly ClientLinkBuilder LinkBuilder = new(Options.Create(new ClientOptions { BaseUrl = "https://app.example.com" }));

    internal static async Task<Application.Invoices.InvoiceDetails?> ReadInvoiceAsync(Guid providerId, Guid invoiceId)
    {
        await using var dbContext = await CreateContextAsync(providerId);
        return await new InvoiceReader(dbContext, new FakeFileStorage(), LinkBuilder, TimeProvider.System).GetAsync(invoiceId, CancellationToken.None);
    }

    internal static async Task<Application.Jobs.JobDetails?> ReadJobAsync(Guid providerId, Guid jobId)
    {
        await using var dbContext = await CreateContextAsync(providerId);
        return await new JobRepository(dbContext).GetAsync(jobId, CancellationToken.None);
    }

    internal static async Task<int> CountInvoicesAsync(Guid providerId)
    {
        await using var dbContext = await CreateContextAsync(currentProviderId: null);
        return await dbContext.Database
            .SqlQuery<int>($"SELECT COUNT(*) AS [Value] FROM Invoices WHERE ProviderId = {providerId}")
            .SingleAsync();
    }

    internal static async Task<int> CountInvoiceLineItemsAsync(Guid invoiceId)
    {
        await using var dbContext = await CreateContextAsync(currentProviderId: null);
        return await dbContext.Database
            .SqlQuery<int>($"SELECT COUNT(*) AS [Value] FROM InvoiceLineItems WHERE InvoiceId = {invoiceId}")
            .SingleAsync();
    }

    internal sealed record Seed(Guid ProviderId, Guid CustomerId, Guid JobId);

    /// <summary>A context with an Invoice added and not saved yet, and the repository that saves it.</summary>
    internal sealed class Prepared(AppDbContext dbContext, InvoiceRepository repository) : IAsyncDisposable
    {
        public Task<Application.Invoices.InvoiceSaveResult> SaveAsync() => repository.SaveChangesAsync(CancellationToken.None);

        public IReadOnlyList<object> TrackedEntries => [.. dbContext.ChangeTracker.Entries()];

        public ValueTask DisposeAsync() => dbContext.DisposeAsync();
    }

    private sealed record SignedIn(Guid Id) : ICurrentProvider
    {
        public Guid? ProviderId => Id;
    }
}