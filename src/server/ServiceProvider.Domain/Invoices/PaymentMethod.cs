namespace ServiceProvider.Domain.Invoices;

/// <summary>How a Paid Invoice was paid (Story 5.9, Design Note 5.9-T1, decision 13). Stored by name; the database CHECK <c>CK_Invoices_PaymentMethod</c> allows only these.</summary>
public enum PaymentMethod
{
    /// <summary>The Customer paid from the link (<see cref="Invoice.Pay"/>).</summary>
    Online,

    /// <summary>The Provider recorded a payment in cash or by check (<see cref="Invoice.PayInCash"/>).</summary>
    Cash,
}