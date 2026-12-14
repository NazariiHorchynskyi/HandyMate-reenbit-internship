using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

using ServiceProvider.Domain.Invoices;

using static ServiceProvider.Infrastructure.Tests.Persistence.DirectInvoiceTestData;

namespace ServiceProvider.Infrastructure.Tests.Persistence;

/// <summary>
/// <c>CK_Invoices_Rejection</c> (Story 5.10, Design Note 5.10/5.11-T1, decision 5): the database refuses a Rejected Invoice without a
/// comment, <c>RejectedOn</c> without a comment, and a Pending or Paid Invoice with <c>RejectedOn</c>; it accepts a Rejected Invoice
/// with both, and a Pending one with a comment only (Revise keeps the comment). The rows are changed by plain SQL, as a later
/// writer that bypasses the model would.
/// </summary>
public sealed class InvoiceRejectionCheckTests
{
    private static readonly DateOnly Day = new(2026, 12, 12);

    [Fact]
    public async Task A_Rejected_Invoice_without_a_comment_is_refused()
    {
        var invoiceId = await PendingInvoiceAsync();

        await AssertRefusedAsync(invoiceId, $"UPDATE Invoices SET Status = 'Rejected', RejectedOn = {Day}, CustomerComment = NULL WHERE Id = {invoiceId}");
    }

    [Fact]
    public async Task A_Rejected_Invoice_without_a_rejection_day_is_refused()
    {
        var invoiceId = await PendingInvoiceAsync();

        await AssertRefusedAsync(invoiceId, $"UPDATE Invoices SET Status = 'Rejected', RejectedOn = NULL, CustomerComment = 'Too much' WHERE Id = {invoiceId}");
    }

    [Fact]
    public async Task A_rejection_day_without_a_comment_is_refused()
    {
        var invoiceId = await PendingInvoiceAsync();

        await AssertRefusedAsync(invoiceId, $"UPDATE Invoices SET RejectedOn = {Day}, CustomerComment = NULL WHERE Id = {invoiceId}");
    }

    [Fact]
    public async Task A_Pending_Invoice_with_a_rejection_day_is_refused()
    {
        var invoiceId = await PendingInvoiceAsync();

        await AssertRefusedAsync(invoiceId, $"UPDATE Invoices SET RejectedOn = {Day}, CustomerComment = 'Too much' WHERE Id = {invoiceId}");
    }

    [Fact]
    public async Task A_Paid_Invoice_with_a_rejection_day_is_refused()
    {
        var invoiceId = await PendingInvoiceAsync();

        await AssertRefusedAsync(
            invoiceId,
            $"UPDATE Invoices SET Status = 'Paid', PaidOn = {Day}, PaidAt = SYSDATETIMEOFFSET(), PaymentMethod = 'Online', RejectedOn = {Day}, CustomerComment = 'Too much' WHERE Id = {invoiceId}");
    }

    [Fact]
    public async Task A_Rejected_Invoice_with_a_rejection_day_and_a_comment_is_accepted()
    {
        var invoiceId = await PendingInvoiceAsync();

        await ExecuteAsync($"UPDATE Invoices SET Status = 'Rejected', RejectedOn = {Day}, CustomerComment = 'Too much' WHERE Id = {invoiceId}");

        Assert.Equal(("Rejected", "Too much"), await StatusAndCommentAsync(invoiceId));
    }

    [Fact]
    public async Task A_Pending_Invoice_with_a_comment_only_is_accepted()
    {
        var invoiceId = await PendingInvoiceAsync();

        await ExecuteAsync($"UPDATE Invoices SET CustomerComment = 'Too much' WHERE Id = {invoiceId}");

        Assert.Equal(("Pending", "Too much"), await StatusAndCommentAsync(invoiceId));
    }

    [Fact]
    public async Task A_Canceled_Invoice_keeps_its_rejection_and_a_Canceled_one_with_a_rejection_day_is_accepted()
    {
        var invoiceId = await PendingInvoiceAsync();

        await ExecuteAsync($"UPDATE Invoices SET Status = 'Canceled', RejectedOn = {Day}, CustomerComment = 'Too much' WHERE Id = {invoiceId}");

        Assert.Equal(("Canceled", "Too much"), await StatusAndCommentAsync(invoiceId));
    }

    private static async Task<Guid> PendingInvoiceAsync()
    {
        var seed = await SeedAsync();
        var (_, invoice) = await CreateAsync(seed.ProviderId, seed.JobId, Valve);
        return invoice.Id;
    }

    private static async Task AssertRefusedAsync(Guid invoiceId, FormattableString sql)
    {
        var exception = await Assert.ThrowsAnyAsync<Exception>(() => ExecuteAsync(sql));

        var sqlException = Assert.IsType<SqlException>(exception is DbUpdateException ? exception.InnerException : exception);
        Assert.Contains("CK_Invoices_Rejection", sqlException.Message, StringComparison.Ordinal);
        Assert.Equal(("Pending", null), await StatusAndNullableCommentAsync(invoiceId));
    }

    private static async Task ExecuteAsync(FormattableString sql)
    {
        await using var dbContext = await CreateContextAsync(currentProviderId: null);
        await dbContext.Database.ExecuteSqlAsync(sql);
    }

    private static async Task<(string, string)> StatusAndCommentAsync(Guid invoiceId)
    {
        var (status, comment) = await StatusAndNullableCommentAsync(invoiceId);
        return (status, comment!);
    }

    private static async Task<(string Status, string? Comment)> StatusAndNullableCommentAsync(Guid invoiceId)
    {
        await using var dbContext = await CreateContextAsync(currentProviderId: null);
        var row = await dbContext.Database
            .SqlQuery<StatusRow>($"SELECT Status, CustomerComment AS Comment FROM Invoices WHERE Id = {invoiceId}")
            .SingleAsync();
        return (row.Status, row.Comment);
    }

    private sealed record StatusRow(string Status, string? Comment);
}