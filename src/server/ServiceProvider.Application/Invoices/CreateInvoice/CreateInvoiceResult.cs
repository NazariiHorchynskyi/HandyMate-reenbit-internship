using ServiceProvider.Application.Estimates;

namespace ServiceProvider.Application.Invoices.CreateInvoice;

public sealed class CreateInvoiceResult
{
    private CreateInvoiceResult(CreateInvoiceStatus status, InvoiceDetails? invoice, IReadOnlyList<EstimateError> errors)
    {
        Status = status;
        Invoice = invoice;
        Errors = errors;
    }

    public CreateInvoiceStatus Status { get; }

    /// <summary>The saved Invoice; set only when <see cref="Status"/> is <see cref="CreateInvoiceStatus.Created"/>.</summary>
    public InvoiceDetails? Invoice { get; }

    /// <summary>The field errors; set only when <see cref="Status"/> is <see cref="CreateInvoiceStatus.Invalid"/>.</summary>
    public IReadOnlyList<EstimateError> Errors { get; }

    public static CreateInvoiceResult Created(InvoiceDetails invoice) => new(CreateInvoiceStatus.Created, invoice, []);

    public static CreateInvoiceResult Invalid(IReadOnlyList<EstimateError> errors) => new(CreateInvoiceStatus.Invalid, null, errors);

    public static CreateInvoiceResult NotFound() => new(CreateInvoiceStatus.NotFound, null, []);

    public static CreateInvoiceResult AlreadyExists() => new(CreateInvoiceStatus.AlreadyExists, null, []);

    public static CreateInvoiceResult ChangedElsewhere() => new(CreateInvoiceStatus.ChangedElsewhere, null, []);
}

public enum CreateInvoiceStatus
{
    Created,

    Invalid,

    NotFound,

    AlreadyExists,

    ChangedElsewhere,
}