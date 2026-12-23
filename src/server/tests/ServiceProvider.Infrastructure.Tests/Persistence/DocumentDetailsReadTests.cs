using Microsoft.EntityFrameworkCore;

using ServiceProvider.Application.Estimates;
using ServiceProvider.Application.Invoices;
using ServiceProvider.Domain.Customers;
using ServiceProvider.Domain.Estimates;
using ServiceProvider.Domain.Invoices;
using ServiceProvider.Infrastructure.Persistence;
using ServiceProvider.Tests.Shared;

using static ServiceProvider.Infrastructure.Tests.Persistence.DirectInvoiceTestData;

namespace ServiceProvider.Infrastructure.Tests.Persistence;

/// <summary>
/// Which Job and Customer details every read of an Estimate and an Invoice shows on SQL Server (BUG-054): the current ones while the
/// document is open and its own copy once closed, on the screen, the Customer's page, the list and the public find. The emails are
/// tested with their outboxes.
/// </summary>
public sealed class DocumentDetailsReadTests
{
    private static readonly DocumentDetails Before = new("Fix kitchen sink", "12 Main St", "Test Customer", "5552345678");
    private static readonly DocumentDetails After = new("Fix bathroom sink", "99 New St", "Renamed Customer", "5559998888");

    [Theory]
    [InlineData(EstimateStatus.Draft)]
    [InlineData(EstimateStatus.NotApproved)]
    public async Task An_open_Estimate_shows_the_current_details_everywhere(EstimateStatus status)
    {
        var (seed, estimateId, token) = await SeedEstimateAsync(status);
        await AssertEstimateShowsAsync(Before, seed, estimateId, token);

        await EditAsync(seed);

        await AssertEstimateShowsAsync(After, seed, estimateId, token);
        await AssertKeepsNothingAsync("Estimates", estimateId);
    }

    [Theory]
    [InlineData(EstimateStatus.Approved)]
    [InlineData(EstimateStatus.Canceled)]
    public async Task A_closed_Estimate_keeps_its_details_everywhere(EstimateStatus status)
    {
        var (seed, estimateId, token) = await SeedEstimateAsync(status);

        await EditAsync(seed);

        await AssertEstimateShowsAsync(Before, seed, estimateId, token);
    }

    [Theory]
    [InlineData(InvoiceStatus.Pending)]
    [InlineData(InvoiceStatus.Rejected)]
    public async Task An_open_Invoice_shows_the_current_details_everywhere(InvoiceStatus status)
    {
        var (seed, invoiceId, token) = await SeedInvoiceAsync(status);
        await AssertInvoiceShowsAsync(Before, seed, invoiceId, token);

        await EditAsync(seed);

        await AssertInvoiceShowsAsync(After, seed, invoiceId, token);
        await AssertKeepsNothingAsync("Invoices", invoiceId);
    }

    [Theory]
    [InlineData(InvoiceStatus.Paid)]
    [InlineData(InvoiceStatus.Canceled)]
    public async Task A_closed_Invoice_keeps_its_details_everywhere(InvoiceStatus status)
    {
        var (seed, invoiceId, token) = await SeedInvoiceAsync(status);

        await EditAsync(seed);

        await AssertInvoiceShowsAsync(Before, seed, invoiceId, token);
    }

    [Fact]
    public async Task Move_to_Active_clears_the_copy_and_shows_the_current_details_again()
    {
        var (seed, estimateId, token) = await SeedEstimateAsync(EstimateStatus.Canceled);
        await EditAsync(seed);

        await ChangeJobAsync(seed, job => job.MoveToActive());

        await AssertEstimateShowsAsync(After, seed, estimateId, token);
        await AssertKeepsNothingAsync("Estimates", estimateId);
    }

    [Fact]
    public async Task After_an_approval_the_Estimate_keeps_its_details_and_its_Invoice_stays_live_and_a_cancel_closes_only_the_Invoice()
    {
        var (seed, estimateId, token) = await SeedEstimateAsync(EstimateStatus.Approved);
        var invoiceId = await IdAsync($"SELECT Id AS Value FROM Invoices WHERE JobId = {seed.JobId}");
        await AssertKeepsNothingAsync("Invoices", invoiceId);

        await EditAsync(seed);
        await ChangeJobAsync(seed, job => job.Cancel(new DateOnly(2026, 12, 23), After));

        await AssertEstimateShowsAsync(Before, seed, estimateId, token);
        Assert.Equal(After, DetailsOf((await ReadInvoiceAsync(seed.ProviderId, invoiceId))!));
    }

    [Fact]
    public async Task Move_to_Active_clears_the_copy_of_an_Invoice_and_shows_the_current_details_again()
    {
        var (seed, invoiceId, token) = await SeedInvoiceAsync(InvoiceStatus.Canceled);
        await EditAsync(seed);

        await ChangeJobAsync(seed, job => job.MoveToActive());

        await AssertInvoiceShowsAsync(After, seed, invoiceId, token);
        await AssertKeepsNothingAsync("Invoices", invoiceId);
    }

    // The status decides, never a null check: a copy left in an open row, or a value a closed one never had, is not mixed in.
    [Fact]
    public async Task A_copy_left_in_an_open_document_is_not_shown()
    {
        var (estimateSeed, estimateId, estimateToken) = await SeedEstimateAsync(EstimateStatus.Draft);
        var (invoiceSeed, invoiceId, invoiceToken) = await SeedInvoiceAsync(InvoiceStatus.Pending);
        await ExecuteAsync($"""
            UPDATE Estimates SET JobTitle = 'Left title', Address = 'Left address', CustomerName = 'Left Name', CustomerPhone = '5550000000' WHERE Id = {estimateId};
            UPDATE Invoices SET JobTitle = 'Left title', Address = 'Left address', CustomerName = 'Left Name', CustomerPhone = '5550000000' WHERE Id = {invoiceId};
            """);

        await AssertEstimateShowsAsync(Before, estimateSeed, estimateId, estimateToken);
        await AssertInvoiceShowsAsync(Before, invoiceSeed, invoiceId, invoiceToken);
    }

    [Fact]
    public async Task A_closed_document_with_no_address_or_phone_shows_none_and_not_the_current_ones()
    {
        var (estimateSeed, estimateId, estimateToken) = await SeedEstimateAsync(EstimateStatus.Canceled);
        var (invoiceSeed, invoiceId, invoiceToken) = await SeedInvoiceAsync(InvoiceStatus.Canceled);
        await ExecuteAsync($"""
            UPDATE Estimates SET Address = NULL, CustomerPhone = NULL WHERE Id = {estimateId};
            UPDATE Invoices SET Address = NULL, CustomerPhone = NULL WHERE Id = {invoiceId};
            """);

        var expected = Before with { Address = null, CustomerPhone = null };
        await AssertEstimateShowsAsync(expected, estimateSeed, estimateId, estimateToken);
        await AssertInvoiceShowsAsync(expected, invoiceSeed, invoiceId, invoiceToken);
    }

    [Fact]
    public async Task An_open_document_of_a_Customer_with_no_phone_shows_none()
    {
        var (estimateSeed, estimateId, estimateToken) = await SeedEstimateAsync(EstimateStatus.Draft);
        var (invoiceSeed, invoiceId, invoiceToken) = await SeedInvoiceAsync(InvoiceStatus.Pending);
        await ExecuteAsync($"DELETE FROM CustomerPhones WHERE CustomerId IN ({estimateSeed.CustomerId}, {invoiceSeed.CustomerId})");

        var expected = Before with { CustomerPhone = null };
        await AssertEstimateShowsAsync(expected, estimateSeed, estimateId, estimateToken);
        await AssertInvoiceShowsAsync(expected, invoiceSeed, invoiceId, invoiceToken);
    }

    // The public queries skip the isolation filter, so the join itself must stay inside the document's Provider.
    [Fact]
    public async Task A_Customer_of_another_Provider_is_never_joined_in()
    {
        var (seed, _, estimateToken) = await SeedEstimateAsync(EstimateStatus.Draft);
        var (invoiceSeed, _, invoiceToken) = await SeedInvoiceAsync(InvoiceStatus.Pending);
        var other = await SeedAsync();
        await ExecuteAsync($"UPDATE Jobs SET CustomerId = {other.CustomerId} WHERE Id IN ({seed.JobId}, {invoiceSeed.JobId})");

        await using var anonymous = await CreateContextAsync(currentProviderId: null);
        Assert.Null(await new PublicEstimateReader(anonymous, new FakeFileStorage()).FindAsync(estimateToken, CancellationToken.None));
        Assert.Null(await new PublicInvoiceReader(anonymous, new FakeFileStorage()).FindAsync(invoiceToken, CancellationToken.None));
        Assert.Null(await new PublicEstimateRepository(anonymous).FindByTokenAsync(estimateToken, CancellationToken.None));
        Assert.Null(await new PublicInvoiceRepository(anonymous).FindByTokenAsync(invoiceToken, CancellationToken.None));
    }

    // An edit of what an open document shows raises its version, so the Customer's open page is told and an answer to the old details is refused.
    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task An_edit_of_the_shown_details_raises_the_version_of_open_documents_only(bool editsJob)
    {
        // The Job's Estimate is Approved and its Invoice Pending; another Provider's Pending Invoice stands by.
        var (seed, estimateId, _) = await SeedEstimateAsync(EstimateStatus.Approved);
        var invoiceId = await IdAsync($"SELECT Id AS Value FROM Invoices WHERE JobId = {seed.JobId}");
        var (_, otherId, _) = await SeedInvoiceAsync(InvoiceStatus.Pending);
        var before = (Estimate: await VersionAsync(estimateId), Invoice: await VersionAsync(invoiceId), Other: await VersionAsync(otherId));

        await EditThroughAppAsync(seed, editsJob);

        Assert.Equal(before with { Invoice = before.Invoice + 1 }, (await VersionAsync(estimateId), await VersionAsync(invoiceId), await VersionAsync(otherId)));
    }

    // The same Provider, so the isolation filter hides nothing: only the condition on the Customer keeps these documents out. One of each
    // kind, as each has an UPDATE of its own.
    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task An_edit_of_the_shown_details_leaves_the_documents_of_another_Customer_of_the_same_Provider(bool editsJob)
    {
        var (seed, invoiceId, _) = await SeedInvoiceAsync(InvoiceStatus.Pending);
        var otherCustomerId = await SaveCustomerAsync(seed.ProviderId);
        var estimateJobId = await SaveJobAsync(seed.ProviderId, otherCustomerId);
        Assert.Equal(EstimateSaveResult.Saved, await CreateEstimateAsync(seed.ProviderId, estimateJobId));
        var otherEstimateId = await IdAsync($"SELECT Id AS Value FROM Estimates WHERE JobId = {estimateJobId}");
        var (_, otherInvoice) = await CreateAsync(seed.ProviderId, await SaveJobAsync(seed.ProviderId, otherCustomerId), Valve);
        var before = (Own: await VersionAsync(invoiceId), Estimate: await VersionAsync(otherEstimateId), Invoice: await VersionAsync(otherInvoice.Id));

        await EditThroughAppAsync(seed, editsJob);

        Assert.Equal(before with { Own = before.Own + 1 }, (await VersionAsync(invoiceId), await VersionAsync(otherEstimateId), await VersionAsync(otherInvoice.Id)));
    }

    [Theory]
    [InlineData(EstimateStatus.Draft, true)]
    [InlineData(EstimateStatus.Draft, false)]
    [InlineData(EstimateStatus.NotApproved, true)]
    [InlineData(EstimateStatus.NotApproved, false)]
    [InlineData(EstimateStatus.Canceled, false)]
    public async Task An_edit_of_the_shown_details_raises_the_version_of_an_Estimate_that_is_open(EstimateStatus status, bool editsJob)
    {
        var (seed, estimateId, _) = await SeedEstimateAsync(status);
        var before = await VersionAsync(estimateId);

        await EditThroughAppAsync(seed, editsJob);

        Assert.Equal(status == EstimateStatus.Canceled ? before : before + 1, await VersionAsync(estimateId));
    }

    [Theory]
    [InlineData(InvoiceStatus.Pending, true, 1)]
    [InlineData(InvoiceStatus.Pending, false, 1)]
    [InlineData(InvoiceStatus.Rejected, true, 1)]
    [InlineData(InvoiceStatus.Rejected, false, 1)]
    [InlineData(InvoiceStatus.Paid, false, 0)]
    [InlineData(InvoiceStatus.Canceled, false, 0)]
    public async Task An_edit_of_the_shown_details_raises_the_version_of_an_Invoice_that_is_open(InvoiceStatus status, bool editsJob, int raisedBy)
    {
        var (seed, invoiceId, _) = await SeedInvoiceAsync(status);
        var before = await VersionAsync(invoiceId);

        await EditThroughAppAsync(seed, editsJob);

        Assert.Equal(before + raisedBy, await VersionAsync(invoiceId));
    }

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task A_payment_that_read_the_details_before_an_edit_is_not_saved(bool editsJob)
    {
        var (seed, invoiceId, token) = await SeedInvoiceAsync(InvoiceStatus.Pending);
        await using var anonymous = await CreateContextAsync(currentProviderId: null);
        var repository = new PublicInvoiceRepository(anonymous);
        var target = (await repository.FindByTokenAsync(token, CancellationToken.None))!;

        await EditThroughAppAsync(seed, editsJob);
        repository.AddEvent(target.Invoice.Pay(DateTimeOffset.UtcNow, target.TimeZoneId, target.Details));

        Assert.Equal(InvoiceSaveResult.ChangedElsewhere, await repository.SaveChangesAsync(CancellationToken.None));
        await AssertKeepsNothingAsync("Invoices", invoiceId);
    }

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task A_cash_payment_that_read_the_details_before_an_edit_is_not_saved(bool editsJob)
    {
        var (seed, invoiceId, _) = await SeedInvoiceAsync(InvoiceStatus.Pending);
        await using var owned = await CreateContextAsync(seed.ProviderId);
        var repository = new InvoiceRepository(owned);
        var invoice = (await repository.FindAsync(invoiceId, CancellationToken.None))!;

        await EditThroughAppAsync(seed, editsJob);
        invoice.PayInCash(DateTimeOffset.UtcNow, "America/Chicago", Before);

        Assert.Equal(InvoiceSaveResult.ChangedElsewhere, await repository.SaveChangesAsync(CancellationToken.None));
        await AssertKeepsNothingAsync("Invoices", invoiceId);
    }

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task A_cancel_that_read_the_details_before_an_edit_is_not_saved(bool editsJob)
    {
        var (seed, invoiceId, _) = await SeedInvoiceAsync(InvoiceStatus.Pending);
        await using var owned = await CreateContextAsync(seed.ProviderId);
        var repository = new JobRepository(owned);
        var job = (await repository.FindAsync(seed.JobId, CancellationToken.None))!;

        await EditThroughAppAsync(seed, editsJob);
        job.Cancel(new DateOnly(2026, 12, 23), Before);

        Assert.False(await repository.SaveChangesAsync(CancellationToken.None));
        await AssertKeepsNothingAsync("Invoices", invoiceId);
    }

    // Another save holds the row this save changes last, then wants the one it has already changed (a Customer edit changes the Customer,
    // then the Invoice; a Job edit the Invoice, then the Job): SQL Server stops this one (the other has a high
    // deadlock priority). It is a lost save, never an exception, and nothing of it stays.
    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task An_edit_chosen_as_the_deadlock_victim_is_a_lost_save(bool editsJob)
    {
        var (seed, invoiceId, _) = await SeedInvoiceAsync(InvoiceStatus.Pending);
        var before = await VersionAsync(invoiceId);
        await using var other = await CreateContextAsync(currentProviderId: null);
        await using var transaction = await other.Database.BeginTransactionAsync();

        // On its own: inside a command with parameters the setting ends with that command.
        await other.Database.ExecuteSqlAsync($"SET DEADLOCK_PRIORITY HIGH");
        await LockAsync(editsJob ? "Jobs" : "Invoices", editsJob ? seed.JobId : invoiceId);
        var otherSession = await other.Database.SqlQuery<int>($"SELECT CAST(@@SPID AS int) AS Value").SingleAsync();

        var edit = Task.Run(() => SaveEditAsync(seed, editsJob));
        await WaitUntilBlockedByAsync(otherSession);
        await LockAsync(editsJob ? "Invoices" : "Customers", editsJob ? invoiceId : seed.CustomerId);
        await transaction.CommitAsync();

        Assert.False(await edit);
        Assert.Equal(before, await VersionAsync(invoiceId));
        Assert.Equal(Before, DetailsOf((await ReadInvoiceAsync(seed.ProviderId, invoiceId))!));

        Task LockAsync(string table, Guid id) => LockRowAsync(other, table, id);
    }

    // The Customer's side of the same meeting: the page's answer is a lost save that the handler tries again, never a server error.
    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task An_answer_chosen_as_the_deadlock_victim_is_a_lost_save(bool pays)
    {
        var (seed, documentId, token) = pays ? await SeedInvoiceAsync(InvoiceStatus.Pending) : await SeedEstimateAsync(EstimateStatus.Draft);
        await using var anonymous = await CreateContextAsync(currentProviderId: null);
        var save = pays ? await PreparePaymentAsync() : await PrepareApprovalAsync();
        await using var other = await CreateContextAsync(currentProviderId: null);
        await using var transaction = await other.Database.BeginTransactionAsync();
        await other.Database.ExecuteSqlAsync($"SET DEADLOCK_PRIORITY HIGH");
        await LockRowAsync(other, "Providers", seed.ProviderId);
        var otherSession = await other.Database.SqlQuery<int>($"SELECT CAST(@@SPID AS int) AS Value").SingleAsync();

        var answer = Task.Run(save);
        await WaitUntilBlockedByAsync(otherSession);
        await LockRowAsync(other, pays ? "Invoices" : "Estimates", documentId);
        await transaction.CommitAsync();

        Assert.True(await answer, "The answer was saved or failed with another result.");
        await AssertKeepsNothingAsync(pays ? "Invoices" : "Estimates", documentId);

        // Each save changes its document and then the Provider's row, as an approval does for the Invoice number. The event is left out: its
        // INSERT would wait for the other save before this one holds anything.
        async Task<Func<Task<bool>>> PreparePaymentAsync()
        {
            var repository = new PublicInvoiceRepository(anonymous);
            var target = (await repository.FindByTokenAsync(token, CancellationToken.None))!;
            target.Invoice.Pay(DateTimeOffset.UtcNow, target.TimeZoneId, target.Details);
            await TouchProviderAsync();
            return async () => await repository.SaveChangesAsync(CancellationToken.None) == InvoiceSaveResult.ChangedElsewhere;
        }

        async Task<Func<Task<bool>>> PrepareApprovalAsync()
        {
            var repository = new PublicEstimateRepository(anonymous);
            var target = (await repository.FindByTokenAsync(token, CancellationToken.None))!;
            target.Estimate.Approve(DateTimeOffset.UtcNow, target.TimeZoneId, target.Details);
            await TouchProviderAsync();
            return async () => await repository.SaveChangesAsync(CancellationToken.None) == EstimateSaveResult.ChangedElsewhere;
        }

        async Task TouchProviderAsync() =>
            (await anonymous.Providers.SingleAsync(each => each.Id == seed.ProviderId)).UpdateProfile("New Name", ["5553334444"], null, null);
    }

    private static async Task LockRowAsync(AppDbContext context, string table, Guid id)
    {
        FormattableString sql = table switch
        {
            "Customers" => $"UPDATE Customers SET Version = Version WHERE Id = {id}",
            "Estimates" => $"UPDATE Estimates SET Version = Version WHERE Id = {id}",
            "Invoices" => $"UPDATE Invoices SET Version = Version WHERE Id = {id}",
            "Jobs" => $"UPDATE Jobs SET Version = Version WHERE Id = {id}",
            "Providers" => $"UPDATE Providers SET Version = Version WHERE Id = {id}",
            _ => throw new ArgumentOutOfRangeException(nameof(table), table, "Unknown table."),
        };
        await context.Database.ExecuteSqlAsync(sql);
    }

    private static async Task WaitUntilBlockedByAsync(int session)
    {
        await using var watcher = await CreateContextAsync(currentProviderId: null);
        for (var attempt = 0; attempt < 200; attempt++)
        {
            if (await watcher.Database.SqlQuery<int>($"SELECT COUNT(*) AS Value FROM sys.dm_exec_requests WHERE blocking_session_id = {session}").SingleAsync() > 0)
            {
                return;
            }

            await Task.Delay(50);
        }

        Assert.Fail("The edit never waited for the other save.");
    }

    // The edit gets in after the answer read the details and before it saves: the answer must lose, never keep the old ones.
    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task An_answer_that_read_the_details_before_an_edit_is_not_saved(bool editsJob)
    {
        var (seed, estimateId, token) = await SeedEstimateAsync(EstimateStatus.Draft);
        await using var anonymous = await CreateContextAsync(currentProviderId: null);
        var repository = new PublicEstimateRepository(anonymous);
        var target = (await repository.FindByTokenAsync(token, CancellationToken.None))!;

        await EditThroughAppAsync(seed, editsJob);
        repository.AddEvent(target.Estimate.Approve(DateTimeOffset.UtcNow, target.TimeZoneId, target.Details));

        Assert.Equal(EstimateSaveResult.ChangedElsewhere, await repository.SaveChangesAsync(CancellationToken.None));
        await AssertKeepsNothingAsync("Estimates", estimateId);
    }

    [Fact]
    public async Task A_Customer_save_that_lost_raises_no_document_version()
    {
        var (seed, estimateId, _) = await SeedEstimateAsync(EstimateStatus.Draft);
        var before = await VersionAsync(estimateId);
        await using var owned = await CreateContextAsync(seed.ProviderId);
        var repository = new CustomerRepository(owned);
        var customer = (await repository.FindAsync(seed.CustomerId, CancellationToken.None))!;
        await ExecuteAsync($"UPDATE Customers SET Version = Version + 1 WHERE Id = {seed.CustomerId}");

        customer.Update("Renamed Customer", customer.Email, ["5559998888"], [], null, null, null);

        Assert.False(await repository.SaveShownDetailsAsync(seed.CustomerId, CancellationToken.None));
        Assert.Equal(before, await VersionAsync(estimateId));
    }

    private static async Task EditThroughAppAsync(Seed seed, bool editsJob) => Assert.True(await SaveEditAsync(seed, editsJob));

    private static async Task<bool> SaveEditAsync(Seed seed, bool editsJob)
    {
        await using var owned = await CreateContextAsync(seed.ProviderId);
        if (editsJob)
        {
            var jobs = new JobRepository(owned);
            (await jobs.FindAsync(seed.JobId, CancellationToken.None))!.Update(After.JobTitle, After.Address);
            return await jobs.SaveChangesAsync(CancellationToken.None);
        }

        var repository = new CustomerRepository(owned);
        var customer = (await repository.FindAsync(seed.CustomerId, CancellationToken.None))!;
        customer.Update(After.CustomerName, customer.Email, [After.CustomerPhone!], [], null, null, null);
        return await repository.SaveShownDetailsAsync(seed.CustomerId, CancellationToken.None);
    }

    private static async Task<Guid> SaveCustomerAsync(Guid providerId)
    {
        await using var owned = await CreateContextAsync(providerId);
        var customer = Customer.Create(providerId, DateTimeOffset.UtcNow, "Other Customer", "other@example.com", ["5554445555"], [], null, null, null);
        owned.Customers.Add(customer);
        await owned.SaveChangesAsync();
        return customer.Id;
    }

    private static async Task<int> VersionAsync(Guid documentId)
    {
        await using var plain = await CreateContextAsync(currentProviderId: null);
        return await plain.Database.SqlQuery<int>(
            $"SELECT Version AS Value FROM Estimates WHERE Id = {documentId} UNION ALL SELECT Version FROM Invoices WHERE Id = {documentId}").SingleAsync();
    }

    private static async Task AssertEstimateShowsAsync(DocumentDetails expected, Seed seed, Guid estimateId, string token)
    {
        await using (var owned = await CreateContextAsync(seed.ProviderId))
        {
            var screen = (await new EstimateReader(owned, new FakeFileStorage(), LinkBuilder, TimeProvider.System).GetAsync(estimateId, CancellationToken.None))!;
            Assert.Equal(expected, new DocumentDetails(screen.JobDescription, screen.Address, screen.CustomerName, screen.CustomerPhone));
            var row = Assert.Single(await new EstimateListReader(owned).ListAsync(CancellationToken.None));
            Assert.Equal((expected.JobTitle, expected.Address, expected.CustomerName), (row.JobTitle, row.Address, row.CustomerName));
        }

        await using var anonymous = await CreateContextAsync(currentProviderId: null);
        var page = (await new PublicEstimateReader(anonymous, new FakeFileStorage()).FindAsync(token, CancellationToken.None))!.View;
        Assert.Equal(expected, new DocumentDetails(page.JobTitle, page.Address, page.CustomerName, page.CustomerPhone));
        var target = (await new PublicEstimateRepository(anonymous).FindByTokenAsync(token, CancellationToken.None))!;
        Assert.Equal(expected, target.Details);
    }

    private static async Task AssertInvoiceShowsAsync(DocumentDetails expected, Seed seed, Guid invoiceId, string token)
    {
        Assert.Equal(expected, DetailsOf((await ReadInvoiceAsync(seed.ProviderId, invoiceId))!));
        await using (var owned = await CreateContextAsync(seed.ProviderId))
        {
            var row = Assert.Single(await new InvoiceListReader(owned).ListAsync(CancellationToken.None));
            Assert.Equal((expected.JobTitle, expected.Address, expected.CustomerName), (row.JobTitle, row.Address, row.CustomerName));
        }

        await using var anonymous = await CreateContextAsync(currentProviderId: null);
        var page = (await new PublicInvoiceReader(anonymous, new FakeFileStorage()).FindAsync(token, CancellationToken.None))!.View;
        Assert.Equal(expected, new DocumentDetails(page.JobTitle, page.Address, page.CustomerName, page.CustomerPhone));
        var target = (await new PublicInvoiceRepository(anonymous).FindByTokenAsync(token, CancellationToken.None))!;
        Assert.Equal(expected, target.Details);
    }

    private static DocumentDetails DetailsOf(InvoiceDetails invoice) =>
        new(invoice.JobDescription, invoice.Address, invoice.CustomerName, invoice.CustomerPhone);

    private static async Task AssertKeepsNothingAsync(string table, Guid id)
    {
        await using var plain = await CreateContextAsync(currentProviderId: null);
        var kept = table == "Estimates"
            ? plain.Database.SqlQuery<int>($"SELECT COUNT(*) AS Value FROM Estimates WHERE Id = {id} AND JobTitle IS NULL AND CustomerName IS NULL AND CustomerPhone IS NULL AND Address IS NULL")
            : plain.Database.SqlQuery<int>($"SELECT COUNT(*) AS Value FROM Invoices WHERE Id = {id} AND JobTitle IS NULL AND CustomerName IS NULL AND CustomerPhone IS NULL AND Address IS NULL");
        Assert.Equal(1, await kept.SingleAsync());
    }

    // An Estimate with a link, brought to the status through the same repositories as the app.
    private static async Task<(Seed Seed, Guid EstimateId, string Token)> SeedEstimateAsync(EstimateStatus status)
    {
        var seed = await SeedAsync();
        Assert.Equal(EstimateSaveResult.Saved, await CreateEstimateAsync(seed.ProviderId, seed.JobId));
        var estimateId = await IdAsync($"SELECT Id AS Value FROM Estimates WHERE JobId = {seed.JobId}");
        string token;
        await using (var owned = await CreateContextAsync(seed.ProviderId))
        {
            var estimate = await owned.Estimates.SingleAsync(each => each.Id == estimateId);
            estimate.GenerateLink(DateTimeOffset.UtcNow);
            await owned.SaveChangesAsync();
            token = estimate.LinkToken!;
        }

        switch (status)
        {
            case EstimateStatus.Approved:
                await ApproveEstimateAsync(seed.ProviderId, estimateId);
                break;
            case EstimateStatus.NotApproved:
                await using (var anonymous = await CreateContextAsync(currentProviderId: null))
                {
                    var repository = new PublicEstimateRepository(anonymous);
                    var target = (await repository.FindByTokenAsync(token, CancellationToken.None))!;
                    repository.AddEvent(target.Estimate.Reject("Too high", DateTimeOffset.UtcNow, target.TimeZoneId));
                    Assert.Equal(EstimateSaveResult.Saved, await repository.SaveChangesAsync(CancellationToken.None));
                }

                break;
            case EstimateStatus.Canceled:
                await ChangeJobAsync(seed, job => job.Cancel(new DateOnly(2026, 12, 23), Before));
                break;
        }

        return (seed, estimateId, token);
    }

    private static async Task<(Seed Seed, Guid InvoiceId, string Token)> SeedInvoiceAsync(InvoiceStatus status)
    {
        var seed = await SeedAsync();
        var (_, created) = await CreateAsync(seed.ProviderId, seed.JobId, Valve);
        string token;
        await using (var owned = await CreateContextAsync(seed.ProviderId))
        {
            var invoice = await owned.Invoices.SingleAsync(each => each.Id == created.Id);
            invoice.GenerateLink(DateTimeOffset.UtcNow);
            await owned.SaveChangesAsync();
            token = invoice.LinkToken!;
        }

        if (status == InvoiceStatus.Canceled)
        {
            await ChangeJobAsync(seed, job => job.Cancel(new DateOnly(2026, 12, 23), Before));
        }
        else if (status != InvoiceStatus.Pending)
        {
            await using var anonymous = await CreateContextAsync(currentProviderId: null);
            var repository = new PublicInvoiceRepository(anonymous);
            var target = (await repository.FindByTokenAsync(token, CancellationToken.None))!;
            repository.AddEvent(status == InvoiceStatus.Paid
                ? target.Invoice.Pay(DateTimeOffset.UtcNow, target.TimeZoneId, target.Details)
                : target.Invoice.Reject("Too high", DateTimeOffset.UtcNow, target.TimeZoneId));
            Assert.Equal(InvoiceSaveResult.Saved, await repository.SaveChangesAsync(CancellationToken.None));
        }

        return (seed, created.Id, token);
    }

    private static async Task ChangeJobAsync(Seed seed, Action<Domain.Jobs.Job> change)
    {
        await using var owned = await CreateContextAsync(seed.ProviderId);
        var repository = new JobRepository(owned);
        change((await repository.FindAsync(seed.JobId, CancellationToken.None))!);
        Assert.True(await repository.SaveChangesAsync(CancellationToken.None));
    }

    // The Provider edits the Job and the Customer, with a new first phone.
    private static Task EditAsync(Seed seed) => ExecuteAsync($"""
        UPDATE Jobs SET Description = 'Fix bathroom sink', Address = '99 New St' WHERE Id = {seed.JobId};
        UPDATE Customers SET Name = 'Renamed Customer' WHERE Id = {seed.CustomerId};
        UPDATE CustomerPhones SET Number = '5559998888' WHERE CustomerId = {seed.CustomerId} AND Position = 0;
        """);

    private static async Task ExecuteAsync(FormattableString sql)
    {
        await using var plain = await CreateContextAsync(currentProviderId: null);
        await plain.Database.ExecuteSqlAsync(sql);
    }

    private static async Task<Guid> IdAsync(FormattableString sql)
    {
        await using var plain = await CreateContextAsync(currentProviderId: null);
        return await plain.Database.SqlQuery<Guid>(sql).SingleAsync();
    }
}