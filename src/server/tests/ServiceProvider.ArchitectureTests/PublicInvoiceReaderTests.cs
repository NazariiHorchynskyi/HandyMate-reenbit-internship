using System.Reflection;

using ServiceProvider.Application.Invoices.PublicInvoices;
using ServiceProvider.Application.Invoices.PublicInvoices.PayInvoice;
using ServiceProvider.Application.Invoices.PublicInvoices.RejectInvoice;

namespace ServiceProvider.ArchitectureTests;

/// <summary>
/// The reader of the Invoice's Customer link ignores the Provider isolation filter on purpose (Design Note 5.9-T1), as the Estimate's
/// does, so only the handlers that check the token (the read, Pay and Reject, which read the answer back) may take it. A new user of it is a deliberate, reviewed change to this list.
/// </summary>
public sealed class PublicInvoiceReaderTests
{
    [Fact]
    public void Only_the_public_invoice_read_pay_and_reject_handlers_take_the_unfiltered_reader()
    {
        var users = new[] { typeof(IPublicInvoiceReader).Assembly, typeof(Infrastructure.DependencyInjection).Assembly, typeof(Api.Dto.EstimateResponse).Assembly }
            .SelectMany(assembly => assembly.GetTypes())
            .Where(type => type.GetConstructors(BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.Instance)
                .Any(constructor => constructor.GetParameters().Any(parameter => parameter.ParameterType == typeof(IPublicInvoiceReader))))
            .ToList();

        Assert.Equal(
            [typeof(PayInvoiceCommandHandler), typeof(PublicInvoiceQueryHandler), typeof(RejectInvoiceCommandHandler)],
            users.OrderBy(user => user.Name, StringComparer.Ordinal));
    }
}