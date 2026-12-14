namespace ServiceProvider.Application.Invoices.CreateInvoiceFromEstimate;

/// <param name="JobId">The Job to give its Invoice again; only the signed-in Provider's own Jobs are found.</param>
public sealed record CreateInvoiceFromEstimateCommand(Guid JobId);