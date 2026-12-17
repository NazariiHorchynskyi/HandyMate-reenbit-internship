using System.Net;
using System.Net.Http.Json;

using Microsoft.Extensions.DependencyInjection;

using ServiceProvider.Api.Errors;
using ServiceProvider.Api.Tests.TestSupport;
using ServiceProvider.Application.Jobs;
using ServiceProvider.Domain.Jobs;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Api.Tests.Controllers;

/// <summary>
/// The Customer's Pay when the Provider changes the Invoice and its Job between the token lookup and the Job lookup (review of PR 567):
/// nothing is saved, and the answer is decided by the row as it is now, not by the Invoice loaded before.
/// </summary>
public sealed partial class PublicInvoicesControllerTests
{
    [Fact]
    public async Task A_Job_canceled_after_the_lookup_gives_410_canceled_and_not_409_changed_elsewhere()
    {
        var race = new PayRace();
        using var factory = await RacingFactoryAsync(race);
        using var client = factory.CreateClient();
        var (_, token, invoiceId) = await MakeLinkAsync(client);
        race.Before = () => ExecuteAsync(factory, $"UPDATE Invoices SET Status = 'Canceled', Version = Version + 1 WHERE Id = {invoiceId}; UPDATE Jobs SET Status = 'Canceled', Version = Version + 1 WHERE Id = (SELECT JobId FROM Invoices WHERE Id = {invoiceId})");

        using var response = await client.PostAsJsonAsync(PayUrl(token), new { version = 0 });

        var problem = await ReadAsync(response, HttpStatusCode.Gone);
        Assert.Equal(ErrorCodes.InvoiceCanceled, problem.GetProperty("code").GetString());
        Assert.Equal(0, await CountAsync(factory, $"SELECT COUNT(*) AS [Value] FROM InvoiceEvents WHERE InvoiceId = {invoiceId}"));
    }

    [Fact]
    public async Task An_Invoice_paid_in_cash_after_the_lookup_gives_409_already_answered_with_paidOn_and_not_changed_elsewhere()
    {
        var race = new PayRace();
        using var factory = await RacingFactoryAsync(race);
        using var client = factory.CreateClient();
        var (_, token, invoiceId) = await MakeLinkAsync(client);
        race.Before = () => ExecuteAsync(factory, $"UPDATE Invoices SET Status = 'Paid', PaidOn = '2026-12-05', PaidAt = SYSDATETIMEOFFSET(), PaymentMethod = 'Cash', Version = Version + 1 WHERE Id = {invoiceId}; UPDATE Jobs SET Status = 'Completed', Version = Version + 1 WHERE Id = (SELECT JobId FROM Invoices WHERE Id = {invoiceId})");

        using var response = await client.PostAsJsonAsync(PayUrl(token), new { version = 0 });

        var problem = await ReadAsync(response, HttpStatusCode.Conflict);
        Assert.Equal(ErrorCodes.InvoiceAlreadyAnswered, problem.GetProperty("code").GetString());
        Assert.Equal("2026-12-05", problem.GetProperty("invoiceAnswer").GetProperty("paidOn").GetString());
        Assert.Equal(0, await CountAsync(factory, $"SELECT COUNT(*) AS [Value] FROM InvoiceEvents WHERE InvoiceId = {invoiceId}"));
    }

    private static async Task<ApiFactory> RacingFactoryAsync(PayRace race) => new(
        connectionString: await SqlServerTestDatabase.GetConnectionStringAsync(),
        configureServices: services =>
        {
            var real = services.Single(service => service.ServiceType == typeof(IJobRepository));
            services.Remove(real);
            services.AddScoped<IJobRepository>(provider => new PayRacingJobRepository(
                (IJobRepository)ActivatorUtilities.CreateInstance(provider, real.ImplementationType!),
                race));
        });

    /// <summary>The Provider's change, run once just before the Job is looked up for the Customer's Pay.</summary>
    private sealed class PayRace
    {
        private Func<Task>? _before;

        public Func<Task>? Before { set => _before = value; }

        public Task RunBeforeAsync() => Interlocked.Exchange(ref _before, null)?.Invoke() ?? Task.CompletedTask;
    }

    private sealed class PayRacingJobRepository(IJobRepository inner, PayRace race) : IJobRepository
    {
        public void Add(Job job) => inner.Add(job);

        public void Remove(Job job) => inner.Remove(job);

        public Task<JobDetails?> GetAsync(Guid jobId, CancellationToken cancellationToken) => inner.GetAsync(jobId, cancellationToken);

        public Task<Job?> FindAsync(Guid jobId, CancellationToken cancellationToken) => inner.FindAsync(jobId, cancellationToken);

        public Task<Job?> FindWithExpensesAsync(Guid jobId, CancellationToken cancellationToken) => inner.FindWithExpensesAsync(jobId, cancellationToken);

        public async Task<Job?> FindToCompleteAsync(Guid jobId, CancellationToken cancellationToken)
        {
            await race.RunBeforeAsync();
            return await inner.FindToCompleteAsync(jobId, cancellationToken);
        }

        public void GuardVersion(Job job) => inner.GuardVersion(job);

        public Task<bool> CustomerExistsAsync(Guid customerId, CancellationToken cancellationToken) => inner.CustomerExistsAsync(customerId, cancellationToken);

        public Task<bool> SaveChangesAsync(CancellationToken cancellationToken) => inner.SaveChangesAsync(cancellationToken);
    }
}