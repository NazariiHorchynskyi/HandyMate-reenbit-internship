// The Migrations folder is treated as generated code (.editorconfig), where nullable annotations need this directive.
#nullable enable

using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

using ServiceProvider.Infrastructure.Persistence;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Infrastructure.Tests.Persistence.Migrations;

/// <summary>
/// The <c>AddInvoiceRejection</c> migration (Story 5.10, Design Note 5.10/5.11-T1, decisions 5, 6 and 10): the type CHECK of
/// <c>InvoiceEvents</c> now allows <c>InvoiceRejected</c>, and the new <c>CK_Invoices_Rejection</c> ties the answer columns to the
/// status; an Invoice that already exists passes it, and <c>Down</c> removes both changes and keeps the rows. The key from
/// <c>InvoiceEvents</c> to <c>Invoices</c> also changes from restrict to cascade, as on <c>EstimateEvents</c>: a Pending Invoice can
/// have an <c>InvoiceRejected</c> event (Reject, then Revise, or Cancel and Move to Active) and is still deleted. The semantics of the
/// CHECK are tested in <c>InvoiceRejectionCheckTests</c>.
/// </summary>
public sealed class AddInvoiceRejectionMigrationTests
{
    private const string Previous = "AddInvoicePayment";
    private const string Target = "AddInvoiceRejection";

    [Fact]
    public async Task Invoices_and_events_saved_before_the_migration_pass_the_new_CHECKs_and_Down_removes_them_and_keeps_the_rows()
    {
        await using var dbContext = CreateContext(await SqlServerTestDatabase.GetNewDatabaseConnectionStringAsync());
        var migrator = dbContext.GetService<IMigrator>();
        await migrator.MigrateAsync(Previous);
        var (pending, paid, eventId) = await InsertInvoicesAsync(dbContext);
        Assert.Equal(0, await CountAsync(dbContext, "CK_Invoices_Rejection"));
        Assert.Equal("NO_ACTION", await DeleteActionAsync(dbContext));

        await migrator.MigrateAsync(Target);

        Assert.Equal(1, await CountAsync(dbContext, "CK_Invoices_Rejection"));
        Assert.Equal(["Paid", "Pending"], await dbContext.Database
            .SqlQuery<string>($"SELECT Status AS Value FROM Invoices WHERE Id IN ({pending}, {paid}) ORDER BY Status")
            .ToListAsync());
        Assert.Contains("InvoiceRejected", await TypeCheckAsync(dbContext), StringComparison.Ordinal);
        Assert.Equal("CASCADE", await DeleteActionAsync(dbContext));

        await migrator.MigrateAsync(Previous);

        Assert.Equal("NO_ACTION", await DeleteActionAsync(dbContext));

        Assert.Equal(0, await CountAsync(dbContext, "CK_Invoices_Rejection"));
        Assert.DoesNotContain("InvoiceRejected", await TypeCheckAsync(dbContext), StringComparison.Ordinal);
        Assert.Contains("InvoicePaid", await TypeCheckAsync(dbContext), StringComparison.Ordinal);
        Assert.Equal(2, await dbContext.Database.SqlQuery<int>($"SELECT COUNT(*) AS Value FROM Invoices WHERE Id IN ({pending}, {paid})").SingleAsync());
        Assert.Equal(1, await dbContext.Database.SqlQuery<int>($"SELECT COUNT(*) AS Value FROM InvoiceEvents WHERE Id = {eventId}").SingleAsync());
    }

    [Fact]
    public async Task The_type_CHECK_of_InvoiceEvents_allows_both_types_and_the_rejection_CHECK_exists()
    {
        await using var dbContext = CreateContext(await SqlServerTestDatabase.GetConnectionStringAsync());

        var typeCheck = await TypeCheckAsync(dbContext);

        Assert.Contains("InvoicePaid", typeCheck, StringComparison.Ordinal);
        Assert.Contains("InvoiceRejected", typeCheck, StringComparison.Ordinal);
        Assert.Equal(1, await CountAsync(dbContext, "CK_Invoices_Rejection"));
    }

    [Fact]
    public async Task Deleting_an_Invoice_deletes_its_events_and_leaves_the_events_of_other_Invoices()
    {
        await using var dbContext = CreateContext(await SqlServerTestDatabase.GetNewDatabaseConnectionStringAsync());
        await dbContext.Database.MigrateAsync();
        var (eventId, invoiceId) = await InsertRejectedEventAsync(dbContext);
        var (otherEventId, _) = await InsertRejectedEventAsync(dbContext);

        await dbContext.Database.ExecuteSqlAsync($"DELETE FROM Invoices WHERE Id = {invoiceId}");

        Assert.Equal(0, await CountEventsAsync(dbContext, eventId));
        Assert.Equal(1, await CountEventsAsync(dbContext, otherEventId));
    }

    [Fact]
    public async Task The_model_has_no_pending_changes_after_the_migration()
    {
        await using var dbContext = CreateContext(await SqlServerTestDatabase.GetConnectionStringAsync());

        Assert.Contains(Target, (await dbContext.Database.GetAppliedMigrationsAsync()).Select(id => id[15..]));
        Assert.False(dbContext.Database.HasPendingModelChanges());
    }

    private static Task<string> TypeCheckAsync(AppDbContext dbContext) => dbContext.Database
        .SqlQuery<string>($"SELECT CHECK_CLAUSE AS Value FROM INFORMATION_SCHEMA.CHECK_CONSTRAINTS WHERE CONSTRAINT_NAME = 'CK_InvoiceEvents_Type'")
        .SingleAsync();

    private static Task<string> DeleteActionAsync(AppDbContext dbContext) => dbContext.Database
        .SqlQuery<string>($"""
            SELECT delete_referential_action_desc AS Value FROM sys.foreign_keys
            WHERE name = 'FK_InvoiceEvents_Invoices_InvoiceId' AND parent_object_id = OBJECT_ID('InvoiceEvents')
            """)
        .SingleAsync();

    private static Task<int> CountEventsAsync(AppDbContext dbContext, Guid eventId) => dbContext.Database
        .SqlQuery<int>($"SELECT COUNT(*) AS Value FROM InvoiceEvents WHERE Id = {eventId}")
        .SingleAsync();

    private static Task<int> CountAsync(AppDbContext dbContext, string checkName) => dbContext.Database
        .SqlQuery<int>($"SELECT COUNT(*) AS Value FROM sys.check_constraints WHERE name = {checkName}")
        .SingleAsync();

    private static AppDbContext CreateContext(string connectionString) =>
        new(new DbContextOptionsBuilder<AppDbContext>().UseSqlServer(connectionString).Options, NoCurrentProvider.Instance);

    // A user, a Provider, a Customer, two Jobs, a Pending and a Paid Invoice and the Paid one's event, with plain SQL as the database was before.
    private static async Task<(Guid Pending, Guid Paid, Guid EventId)> InsertInvoicesAsync(AppDbContext dbContext)
    {
        var (userId, providerId, customerId) = (Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid());
        var (firstJob, secondJob, pending, paid, eventId) = (Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid());
        var email = $"invoice.rejection.{Guid.NewGuid():N}@example.com";
        var created = new DateOnly(2026, 12, 11);
        var now = DateTimeOffset.UtcNow;
        await dbContext.Database.ExecuteSqlAsync($"""
            INSERT INTO AspNetUsers (Id, UserName, NormalizedUserName, Email, NormalizedEmail, EmailConfirmed, PhoneNumberConfirmed, TwoFactorEnabled, LockoutEnabled, AccessFailedCount)
            VALUES ({userId}, {email}, {email.ToUpperInvariant()}, {email}, {email.ToUpperInvariant()}, 1, 0, 0, 0, 0);
            INSERT INTO Providers (Id, UserId, TimeZoneId, Version, LastEstimateNumber, LastInvoiceNumber, CreatedAt, TrialStartedAt)
            VALUES ({providerId}, {userId}, 'America/Chicago', 0, 1, 2, {now}, {now});
            INSERT INTO Customers (Id, ProviderId, Name, Email, CreatedAt, Version)
            VALUES ({customerId}, {providerId}, 'Test Customer', 'test.customer@example.com', {now}, 0);
            INSERT INTO Jobs (Id, ProviderId, CustomerId, Description, Status, CreatedOn, Version)
            VALUES ({firstJob}, {providerId}, {customerId}, 'Fix kitchen sink', 'Active', {created}, 0),
                   ({secondJob}, {providerId}, {customerId}, 'Fix bathroom sink', 'Active', {created}, 0);
            INSERT INTO Invoices (Id, ProviderId, JobId, Number, Status, CreatedOn, CustomerName, Subtotal, Total, Version)
            VALUES ({pending}, {providerId}, {firstJob}, 'I-0001', 'Pending', {created}, 'Test Customer', 10.00, 10.00, 0);
            INSERT INTO Invoices (Id, ProviderId, JobId, Number, Status, CreatedOn, CustomerName, Subtotal, Total, Version, PaidOn, PaidAt, PaymentMethod)
            VALUES ({paid}, {providerId}, {secondJob}, 'I-0002', 'Paid', {created}, 'Test Customer', 10.00, 10.00, 1, {created}, {now}, 'Online');
            INSERT INTO InvoiceEvents (Id, ProviderId, InvoiceId, Type, OccurredAt, [On], Comment)
            VALUES ({eventId}, {providerId}, {paid}, 'InvoicePaid', {now}, {created}, NULL);
            """);
        return (pending, paid, eventId);
    }

    // A user, a Provider, a Customer, a Job, a Pending Invoice that was rejected before (the comment stays after a Revise) and its
    // InvoiceRejected event, with plain SQL.
    private static async Task<(Guid EventId, Guid InvoiceId)> InsertRejectedEventAsync(AppDbContext dbContext)
    {
        var (userId, providerId, customerId, jobId, invoiceId, eventId) = (Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid());
        var email = $"invoice.cascade.{Guid.NewGuid():N}@example.com";
        var day = new DateOnly(2026, 12, 6);
        var occurredAt = new DateTimeOffset(2026, 12, 6, 15, 0, 0, TimeSpan.Zero);
        await dbContext.Database.ExecuteSqlAsync($"""
            INSERT INTO AspNetUsers (Id, UserName, NormalizedUserName, Email, NormalizedEmail, EmailConfirmed, PhoneNumberConfirmed, TwoFactorEnabled, LockoutEnabled, AccessFailedCount)
            VALUES ({userId}, {email}, {email.ToUpperInvariant()}, {email}, {email.ToUpperInvariant()}, 1, 0, 0, 0, 0);
            INSERT INTO Providers (Id, UserId, TimeZoneId, Version, LastEstimateNumber, LastInvoiceNumber, CreatedAt, TrialStartedAt)
            VALUES ({providerId}, {userId}, 'America/Chicago', 0, 1, 1, {occurredAt}, {occurredAt});
            INSERT INTO Customers (Id, ProviderId, Name, Email, CreatedAt, Version)
            VALUES ({customerId}, {providerId}, 'Test Customer', 'test.customer@example.com', {occurredAt}, 0);
            INSERT INTO Jobs (Id, ProviderId, CustomerId, Description, Status, CreatedOn, Version)
            VALUES ({jobId}, {providerId}, {customerId}, 'Fix kitchen sink', 'Active', {day}, 0);
            INSERT INTO Invoices (Id, ProviderId, JobId, Number, Status, CreatedOn, CustomerName, Subtotal, Total, Version)
            VALUES ({invoiceId}, {providerId}, {jobId}, 'I-0001', 'Pending', {day}, 'Test Customer', 10.00, 10.00, 2);
            INSERT INTO InvoiceEvents (Id, ProviderId, InvoiceId, Type, OccurredAt, [On], Comment)
            VALUES ({eventId}, {providerId}, {invoiceId}, 'InvoiceRejected', {occurredAt}, {day}, 'Too high');
            """);
        return (eventId, invoiceId);
    }
}
