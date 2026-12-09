using ServiceProvider.Application.Jobs;
using ServiceProvider.Application.Providers;

namespace ServiceProvider.Application.Invoices.CreateInvoice;

/// <summary>Makes the Pending Invoice of a Job directly, with no Estimate (Story 5.2, Design Note 5.2-T1). Stub: the checks and the save come with the implementation.</summary>
public sealed class CreateInvoiceCommandHandler
{
    public CreateInvoiceCommandHandler(
        IJobRepository jobRepository,
        IInvoiceRepository repository,
        IProviderRepository providerRepository,
        IInvoiceReader reader,
        ICurrentProvider currentProvider,
        TimeProvider timeProvider)
    {
    }

    public Task<CreateInvoiceResult> HandleAsync(CreateInvoiceCommand command, CancellationToken cancellationToken) =>
        throw new NotImplementedException();
}