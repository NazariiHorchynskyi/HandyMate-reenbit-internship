using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

using ServiceProvider.Application.Estimates;
using ServiceProvider.Application.Providers;
using ServiceProvider.Domain.CatalogItems;
using ServiceProvider.Domain.Customers;
using ServiceProvider.Domain.Estimates;
using ServiceProvider.Domain.Jobs;
using ServiceProvider.Domain.Providers;
using ServiceProvider.Infrastructure.Identity;
using ServiceProvider.Infrastructure.Persistence;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Infrastructure.Tests.Persistence;

/// <summary>
/// <see cref="EstimateRepository"/>, <see cref="EstimateReader"/> and the Estimate parts of <see cref="JobRepository"/> (Story 4.1,
/// Design Note 4.1-T1, sections 2 and 5), on the test SQL Server container (<see cref="SqlServerTestDatabase"/>): the
/// Estimate and the Provider's new number are saved together, a duplicate for a Job or a lost number is refused and
/// saves nothing, and another Provider's Estimate is invisible.
/// </summary>
/// <remarks>Every test seeds Providers of its own, so tests share the database.</remarks>
public sealed partial class EstimateRepositoryTests
{
    private const string Chicago = "America/Chicago";
    private static readonly EstimateLineItemInput Valve = new("Valve", 45m, CatalogItemType.Material, TaxStatus.Taxable, 2);
    private static readonly EstimateLineItemInput Labor = new("Labor", 80.5m, CatalogItemType.Service, TaxStatus.NotTaxable, 1);

    [Fact]
    public async Task An_Estimate_is_saved_with_the_Provider_number_and_read_back_with_everything()
    {
        var seed = await SeedAsync();
        var versionBefore = (await LoadProviderAsync(seed.Provider.Id)).Version;

        var (result, estimate) = await CreateAsync(seed.Provider.Id, seed.JobId, Valve, Labor);

        Assert.Equal(EstimateSaveResult.Saved, result);
        var read = (await ReadAsync(seed.Provider.Id, estimate.Id))!;
        Assert.Equal((estimate.Id, seed.JobId, "E-0001", EstimateStatus.Draft, 0), (read.Id, read.JobId, read.Number, read.Status, read.Version));
        Assert.Equal(DateOnly.FromDateTime(JobRules.NowIn(DateTimeOffset.UtcNow, Chicago)), read.CreatedOn);
        Assert.Equal(("Test Customer", "5552345678", "12 Main St", "Fix kitchen sink"), (read.CustomerName, read.CustomerPhone, read.Address, read.JobDescription));
        Assert.Equal(["Valve", "Labor"], read.Items.Select(item => item.Name));
        Assert.Equal([45.00m, 80.50m], read.Items.Select(item => item.UnitPrice));
        Assert.Equal([CatalogItemType.Material, CatalogItemType.Service], read.Items.Select(item => item.Type));
        Assert.Equal([true, false], read.Items.Select(item => item.Taxable));
        Assert.Equal([2, 1], read.Items.Select(item => item.Quantity));
        Assert.Equal(("Sales tax", 8.875m), (read.TaxName, read.TaxRate));
        Assert.Equal((170.5m, 7.99m, 178.49m), (read.Subtotal, read.Tax, read.Total));
        var provider = await LoadProviderAsync(seed.Provider.Id);
        Assert.Equal((1, versionBefore + 1), (provider.LastEstimateNumber, provider.Version));
        Assert.Equal(0, (await LoadJobAsync(seed.Provider.Id, seed.JobId)).Version);
    }

    [Fact]
    public async Task The_next_Estimate_of_the_Provider_gets_the_next_number()
    {
        var seed = await SeedAsync();
        var secondJobId = await SaveJobAsync(seed.Provider.Id, seed.CustomerId);
        await CreateAsync(seed.Provider.Id, seed.JobId, Valve);

        var (result, second) = await CreateAsync(seed.Provider.Id, secondJobId, Valve);

        Assert.Equal(EstimateSaveResult.Saved, result);
        Assert.Equal("E-0002", second.Number);
        Assert.Equal(2, (await LoadProviderAsync(seed.Provider.Id)).LastEstimateNumber);
    }

    [Fact]
    public async Task Two_Estimates_for_different_Jobs_made_from_the_same_Provider_read_lose_the_second_and_use_no_number()
    {
        var seed = await SeedAsync();
        var secondJobId = await SaveJobAsync(seed.Provider.Id, seed.CustomerId);
        var versionBefore = (await LoadProviderAsync(seed.Provider.Id)).Version;
        await using var first = await PrepareAsync(seed.Provider.Id, seed.JobId);
        await using var second = await PrepareAsync(seed.Provider.Id, secondJobId);

        Assert.Equal(EstimateSaveResult.Saved, await first.SaveAsync());
        Assert.Equal(EstimateSaveResult.ChangedElsewhere, await second.SaveAsync());

        Assert.Equal(1, await CountEstimatesAsync(seed.Provider.Id));
        var provider = await LoadProviderAsync(seed.Provider.Id);
        Assert.Equal((1, versionBefore + 1), (provider.LastEstimateNumber, provider.Version));

        // The repeat reads the Provider as it is now and takes the next number.
        var (repeat, estimate) = await CreateAsync(seed.Provider.Id, secondJobId, Valve);
        Assert.Equal(EstimateSaveResult.Saved, repeat);
        Assert.Equal("E-0002", estimate.Number);
    }

    [Fact]
    public async Task A_second_Estimate_for_the_same_Job_from_stale_reads_saves_only_the_first()
    {
        var seed = await SeedAsync();
        await using var first = await PrepareAsync(seed.Provider.Id, seed.JobId);
        await using var second = await PrepareAsync(seed.Provider.Id, seed.JobId);

        Assert.Equal(EstimateSaveResult.Saved, await first.SaveAsync());
        var result = await second.SaveAsync();

        Assert.True(result is EstimateSaveResult.AlreadyExists or EstimateSaveResult.ChangedElsewhere, $"Unexpected result {result}.");
        Assert.Equal(1, await CountEstimatesAsync(seed.Provider.Id));
        Assert.Equal(1, (await LoadProviderAsync(seed.Provider.Id)).LastEstimateNumber);
    }

    [Fact]
    public async Task A_second_Estimate_for_a_Job_read_before_the_first_one_is_already_exists_and_does_not_use_a_number()
    {
        var seed = await SeedAsync();
        var versionBefore = (await LoadProviderAsync(seed.Provider.Id)).Version;

        // The second save reads the Job without an Estimate, then the first save lands, then the second reads the Provider.
        await using var staleJob = await CreateContextAsync(seed.Provider.Id);
        var jobRepository = new JobRepository(staleJob);
        var job = (await jobRepository.FindAsync(seed.JobId, CancellationToken.None))!;
        await CreateAsync(seed.Provider.Id, seed.JobId, Valve);
        var repository = new EstimateRepository(staleJob);
        var provider = (await new ProviderRepository(staleJob).FindAsync(seed.Provider.Id, CancellationToken.None))!;
        var customer = (await new CustomerRepository(staleJob).FindAsync(job.CustomerId, CancellationToken.None))!;
        repository.Add(Estimate.Create(provider, job, customer, DateTimeOffset.UtcNow, [Labor]));

        var result = await repository.SaveChangesAsync(CancellationToken.None);

        Assert.Equal(EstimateSaveResult.AlreadyExists, result);
        Assert.Equal(1, await CountEstimatesAsync(seed.Provider.Id));
        var stored = await LoadProviderAsync(seed.Provider.Id);
        Assert.Equal((1, versionBefore + 1), (stored.LastEstimateNumber, stored.Version));
        Assert.Empty(staleJob.ChangeTracker.Entries());
    }

    // The Provider's version is not the only guard of a number: the unique index on the Provider and the number is the last
    // one. Here the counter is put back, so the version still matches and only the index refuses the repeated number.
    [Fact]
    public async Task A_repeated_Provider_number_is_changed_elsewhere_and_saves_nothing()
    {
        var seed = await SeedAsync();
        var secondJobId = await SaveJobAsync(seed.Provider.Id, seed.CustomerId);
        await CreateAsync(seed.Provider.Id, seed.JobId, Valve);
        await using (var reset = await CreateContextAsync(currentProviderId: null))
        {
            await reset.Database.ExecuteSqlAsync($"UPDATE Providers SET LastEstimateNumber = 0 WHERE Id = {seed.Provider.Id}");
        }

        await using var repeated = await PrepareAsync(seed.Provider.Id, secondJobId);
        var result = await repeated.SaveAsync();

        Assert.Equal(EstimateSaveResult.ChangedElsewhere, result);
        Assert.Equal(1, await CountEstimatesAsync(seed.Provider.Id));
        Assert.Equal(0, (await LoadProviderAsync(seed.Provider.Id)).LastEstimateNumber);
        Assert.Empty(repeated.TrackedEntries);
    }

    [Fact]
    public async Task Cancel_and_Move_to_Active_change_the_Estimate_in_the_same_save_and_raise_only_the_Job_version()
    {
        var seed = await SeedAsync();
        var (_, estimate) = await CreateAsync(seed.Provider.Id, seed.JobId, Valve);

        await ChangeJobAsync(seed.Provider.Id, seed.JobId, job => job.Cancel(new DateOnly(2026, 12, 1), TestDocumentDetails.Any));

        Assert.Equal(EstimateStatus.Canceled, (await ReadAsync(seed.Provider.Id, estimate.Id))!.Status);
        Assert.Equal(1, (await LoadJobAsync(seed.Provider.Id, seed.JobId)).Version);

        await ChangeJobAsync(seed.Provider.Id, seed.JobId, job => job.MoveToActive());

        var read = (await ReadAsync(seed.Provider.Id, estimate.Id))!;
        Assert.Equal((EstimateStatus.Draft, 2, "E-0001"), (read.Status, read.Version, read.Number));
        Assert.Equal(["Valve"], read.Items.Select(item => item.Name));
        Assert.Equal(2, (await LoadJobAsync(seed.Provider.Id, seed.JobId)).Version);
    }

    [Fact]
    public async Task The_Job_read_has_the_Estimate_summary_with_the_stored_total()
    {
        var seed = await SeedAsync();
        var (_, estimate) = await CreateAsync(seed.Provider.Id, seed.JobId, Valve, Labor);

        var job = (await ReadJobAsync(seed.Provider.Id, seed.JobId))!;

        Assert.Equal(
            new EstimateSummary(estimate.Id, "E-0001", EstimateStatus.Draft, estimate.CreatedOn, 178.49m, 0),
            job.Estimate);
        await ChangeJobAsync(seed.Provider.Id, seed.JobId, each => each.Cancel(new DateOnly(2026, 12, 1), TestDocumentDetails.Any));
        Assert.Equal(EstimateStatus.Canceled, (await ReadJobAsync(seed.Provider.Id, seed.JobId))!.Estimate!.Status);
    }

    [Fact]
    public async Task The_tax_and_the_money_are_stored_and_read_back_not_worked_out_again()
    {
        var seed = await SeedAsync();
        var (_, estimate) = await CreateAsync(seed.Provider.Id, seed.JobId, Valve, Labor);

        await ChangeTaxAsync(seed.Provider.Id, TaxSettings.Create("VAT", 20m));

        var read = (await ReadAsync(seed.Provider.Id, estimate.Id))!;
        Assert.Equal(("Sales tax", 8.875m), (read.TaxName, read.TaxRate));
        Assert.Equal((170.5m, 7.99m, 178.49m), (read.Subtotal, read.Tax, read.Total));
        Assert.Equal(178.49m, (await ReadJobAsync(seed.Provider.Id, seed.JobId))!.Estimate!.Total);
        await using var plain = await CreateContextAsync(currentProviderId: null);
        var row = await plain.Database
            .SqlQuery<MoneyRow>($"SELECT TaxName, TaxRate, Subtotal, Tax, Total FROM Estimates WHERE Id = {estimate.Id}")
            .SingleAsync();
        Assert.Equal(new MoneyRow("Sales tax", 8.875m, 170.50m, 7.99m, 178.49m), row);
    }

    [Fact]
    public async Task An_Estimate_with_no_Taxable_item_stores_no_tax_and_its_total_is_the_subtotal()
    {
        var seed = await SeedAsync();
        var (_, estimate) = await CreateAsync(seed.Provider.Id, seed.JobId, Labor);

        var read = (await ReadAsync(seed.Provider.Id, estimate.Id))!;

        Assert.Equal((null, null, null), (read.TaxName, read.TaxRate, read.Tax));
        Assert.Equal((80.5m, 80.5m), (read.Subtotal, read.Total));
        Assert.Equal(80.5m, (await ReadJobAsync(seed.Provider.Id, seed.JobId))!.Estimate!.Total);
    }

    [Fact]
    public async Task Each_Providers_Estimate_is_stored_with_its_own_tax()
    {
        var first = await SeedAsync(TaxSettings.Create("State tax", 5m));
        var second = await SeedAsync(TaxSettings.Create("VAT", 10m));

        var (_, one) = await CreateAsync(first.Provider.Id, first.JobId, Valve);
        var (_, two) = await CreateAsync(second.Provider.Id, second.JobId, Valve);

        var readOne = (await ReadAsync(first.Provider.Id, one.Id))!;
        var readTwo = (await ReadAsync(second.Provider.Id, two.Id))!;
        Assert.Equal(("State tax", 5m, 4.5m, 94.5m), (readOne.TaxName, readOne.TaxRate, readOne.Tax, readOne.Total));
        Assert.Equal(("VAT", 10m, 9m, 99m), (readTwo.TaxName, readTwo.TaxRate, readTwo.Tax, readTwo.Total));
    }

    [Fact]
    public async Task The_largest_Total_the_limits_allow_is_stored_and_read_back_exactly()
    {
        var seed = await SeedAsync(TaxSettings.Create("Tax", 100m));
        var item = Valve with { UnitPrice = 999_999.99m, Quantity = 999 };

        var (result, estimate) = await CreateAsync(seed.Provider.Id, seed.JobId, [.. Enumerable.Repeat(item, 20)]);

        Assert.Equal(EstimateSaveResult.Saved, result);
        var read = (await ReadAsync(seed.Provider.Id, estimate.Id))!;
        Assert.Equal((19_979_999_800.20m, 19_979_999_800.20m, 39_959_999_600.40m), (read.Subtotal, read.Tax, read.Total));
        Assert.Equal(39_959_999_600.40m, (await ReadJobAsync(seed.Provider.Id, seed.JobId))!.Estimate!.Total);
    }

    [Fact]
    public async Task A_Job_without_an_Estimate_reads_with_no_summary()
    {
        var seed = await SeedAsync();

        Assert.Null((await ReadJobAsync(seed.Provider.Id, seed.JobId))!.Estimate);
    }

    [Fact]
    public async Task Another_Providers_Estimate_and_Job_are_invisible()
    {
        var seed = await SeedAsync();
        var other = await SeedAsync();
        var (_, estimate) = await CreateAsync(seed.Provider.Id, seed.JobId, Valve);

        Assert.Null(await ReadAsync(other.Provider.Id, estimate.Id));
        Assert.Null(await ReadJobAsync(other.Provider.Id, seed.JobId));
        await using var dbContext = await CreateContextAsync(other.Provider.Id);
        Assert.Null(await new JobRepository(dbContext).FindAsync(seed.JobId, CancellationToken.None));
        Assert.False(await dbContext.Estimates.AnyAsync(each => each.Id == estimate.Id));
    }

    [Fact]
    public async Task A_missing_Estimate_reads_as_null()
    {
        var seed = await SeedAsync();

        Assert.Null(await ReadAsync(seed.Provider.Id, Guid.NewGuid()));
    }

    [Fact]
    public async Task The_company_block_is_read_live_from_the_profile()
    {
        var seed = await SeedAsync();
        var (_, estimate) = await CreateAsync(seed.Provider.Id, seed.JobId, Valve);
        Assert.Equal(
            (FakeFileStorage.LinkPrefix + "logos/" + seed.LogoBlobName + "?sig=fake", "Acme Plumbing", "5552223333", "1 Shop Rd"),
            Company(await ReadAsync(seed.Provider.Id, estimate.Id)));

        await using (var dbContext = await CreateContextAsync(seed.Provider.Id))
        {
            var provider = (await new ProviderRepository(dbContext).FindAsync(seed.Provider.Id, CancellationToken.None))!;
            provider.UpdateProfile("New Name", ["5553334444", "5555556666"], null, null);
            provider.RemoveLogo();
            Assert.True(await new ProviderRepository(dbContext).SaveChangesAsync(CancellationToken.None));
        }

        var changed = (await ReadAsync(seed.Provider.Id, estimate.Id))!;
        Assert.Equal((null, "New Name", "5553334444,5555556666", null), Company(changed));
    }

    [Fact]
    public async Task A_Job_with_an_Estimate_cannot_be_deleted()
    {
        var seed = await SeedAsync();
        await CreateAsync(seed.Provider.Id, seed.JobId, Valve);
        await using var plain = await CreateContextAsync(currentProviderId: null);

        await Assert.ThrowsAsync<SqlException>(() => plain.Database.ExecuteSqlAsync($"DELETE FROM Jobs WHERE Id = {seed.JobId}"));
    }

    [Fact]
    public async Task The_read_of_a_Job_with_a_Draft_Estimate_says_it_can_be_deleted_and_has_a_draft_document()
    {
        var seed = await SeedAsync();
        var (_, estimate) = await CreateAsync(seed.Provider.Id, seed.JobId, Valve);

        var job = (await ReadJobAsync(seed.Provider.Id, seed.JobId))!;

        Assert.Equal(estimate.Id, job.Estimate!.Id);
        Assert.True(job.CanBeDeleted);
        Assert.True(job.HasDraftDocuments);
        Assert.False(job.HasExpenses);
    }

    [Theory]
    [InlineData("Approved")]
    [InlineData("NotApproved")]
    [InlineData("Canceled")]
    public async Task The_read_of_a_Job_whose_Estimate_the_Customer_answered_says_it_cannot_be_deleted(string status)
    {
        var seed = await SeedAsync();
        await CreateAsync(seed.Provider.Id, seed.JobId, Valve);
        // Nothing in the Domain sets these two yet (Story 4.6), so the row is changed the way the answer will.
        await using (var plain = await CreateContextAsync(currentProviderId: null))
        {
            await plain.Database.ExecuteSqlAsync($"UPDATE Estimates SET Status = {status} WHERE JobId = {seed.JobId}");
        }

        var job = (await ReadJobAsync(seed.Provider.Id, seed.JobId))!;

        Assert.False(job.CanBeDeleted);
        Assert.False(job.HasDraftDocuments);
    }

    [Fact]
    public async Task Remove_and_save_delete_a_Job_with_its_Draft_Estimate_and_Line_items_and_the_number_is_not_used_again()
    {
        var seed = await SeedAsync();
        var secondJobId = await SaveJobAsync(seed.Provider.Id, seed.CustomerId);
        var (_, estimate) = await CreateAsync(seed.Provider.Id, seed.JobId, Valve, Labor);

        await using (var dbContext = await CreateContextAsync(seed.Provider.Id))
        {
            var repository = new JobRepository(dbContext);
            var stored = (await repository.FindAsync(seed.JobId, CancellationToken.None))!;
            stored.GuardDelete();
            repository.Remove(stored);
            Assert.True(await repository.SaveChangesAsync(CancellationToken.None));
        }

        Assert.Null(await ReadJobAsync(seed.Provider.Id, seed.JobId));
        Assert.Null(await ReadAsync(seed.Provider.Id, estimate.Id));
        Assert.Equal(0, await CountEstimatesAsync(seed.Provider.Id));
        Assert.Equal(0, await CountLineItemsAsync(estimate.Id));
        var (_, next) = await CreateAsync(seed.Provider.Id, secondJobId, Valve);
        Assert.Equal("E-0002", next.Number);
    }

    [Fact]
    public async Task Another_Providers_Job_with_an_Estimate_is_not_found_and_stays_when_a_delete_is_tried()
    {
        var seed = await SeedAsync();
        var other = await SeedAsync();
        await CreateAsync(seed.Provider.Id, seed.JobId, Valve);

        await using (var dbContext = await CreateContextAsync(other.Provider.Id))
        {
            Assert.Null(await new JobRepository(dbContext).FindAsync(seed.JobId, CancellationToken.None));
        }

        Assert.NotNull(await ReadJobAsync(seed.Provider.Id, seed.JobId));
        Assert.Equal(1, await CountEstimatesAsync(seed.Provider.Id));
    }

    // Edit and delete (Story 4.4, Design Note 4.4-T1).
    [Fact]
    public async Task FindAsync_returns_the_tracked_Estimate_with_its_Line_items_and_nothing_for_another_Provider()
    {
        var seed = await SeedAsync();
        var other = await SeedAsync();
        var (_, estimate) = await CreateAsync(seed.Provider.Id, seed.JobId, Valve, Labor);

        await using (var dbContext = await CreateContextAsync(seed.Provider.Id))
        {
            var found = (await new EstimateRepository(dbContext).FindAsync(estimate.Id, CancellationToken.None))!;

            Assert.Equal(["Valve", "Labor"], found.Items.Select(item => item.Name));
            Assert.Contains(found, dbContext.ChangeTracker.Entries<Estimate>().Select(entry => entry.Entity));
            Assert.Null(await new EstimateRepository(dbContext).FindAsync(Guid.NewGuid(), CancellationToken.None));
        }

        await using var otherContext = await CreateContextAsync(other.Provider.Id);
        Assert.Null(await new EstimateRepository(otherContext).FindAsync(estimate.Id, CancellationToken.None));
    }

    [Fact]
    public async Task Update_and_save_replace_the_Line_items_and_raise_the_version_without_touching_the_Provider_or_the_Job()
    {
        var seed = await SeedAsync();
        var (_, estimate) = await CreateAsync(seed.Provider.Id, seed.JobId, Valve, Labor);
        var providerBefore = await LoadProviderAsync(seed.Provider.Id);
        var oldIds = estimate.Items.Select(item => item.Id).ToArray();

        await using (var dbContext = await CreateContextAsync(seed.Provider.Id))
        {
            var repository = new EstimateRepository(dbContext);
            var provider = (await new ProviderRepository(dbContext).FindAsync(seed.Provider.Id, CancellationToken.None))!;
            var stored = (await repository.FindAsync(estimate.Id, CancellationToken.None))!;
            stored.Update(provider, DateTimeOffset.UtcNow, [Labor with { Quantity = 4 }, Valve with { Name = "Pipe" }, Valve]);
            Assert.Equal(EstimateSaveResult.Saved, await repository.SaveChangesAsync(CancellationToken.None));
        }

        var read = (await ReadAsync(seed.Provider.Id, estimate.Id))!;
        Assert.Equal(["Labor", "Pipe", "Valve"], read.Items.Select(item => item.Name));
        Assert.Equal([4, 2, 2], read.Items.Select(item => item.Quantity));
        Assert.Empty(read.Items.Select(item => item.Id).Intersect(oldIds));
        Assert.Equal((1, "E-0001", EstimateStatus.Draft), (read.Version, read.Number, read.Status));
        Assert.Equal(3, await CountLineItemsAsync(estimate.Id));
        var providerAfter = await LoadProviderAsync(seed.Provider.Id);
        Assert.Equal((providerBefore.Version, providerBefore.LastEstimateNumber), (providerAfter.Version, providerAfter.LastEstimateNumber));
        Assert.Equal(0, (await LoadJobAsync(seed.Provider.Id, seed.JobId)).Version);
    }

    [Fact]
    public async Task Remove_and_save_delete_the_Estimate_with_its_Line_items_and_leave_the_Job_without_one()
    {
        var seed = await SeedAsync();
        var (_, estimate) = await CreateAsync(seed.Provider.Id, seed.JobId, Valve, Labor);
        var providerBefore = await LoadProviderAsync(seed.Provider.Id);

        await using (var dbContext = await CreateContextAsync(seed.Provider.Id))
        {
            var repository = new EstimateRepository(dbContext);
            var job = (await new JobRepository(dbContext).FindAsync(seed.JobId, CancellationToken.None))!;
            var stored = (await repository.FindAsync(estimate.Id, CancellationToken.None))!;
            stored.GuardDraft();
            repository.Remove(stored);
            Assert.Equal(EstimateSaveResult.Saved, await repository.SaveChangesAsync(CancellationToken.None));
            Assert.Null(job.Estimate);
        }

        Assert.Null(await ReadAsync(seed.Provider.Id, estimate.Id));
        Assert.Equal(0, await CountEstimatesAsync(seed.Provider.Id));
        Assert.Equal(0, await CountLineItemsAsync(estimate.Id));
        Assert.Null((await ReadJobAsync(seed.Provider.Id, seed.JobId))!.Estimate);
        var providerAfter = await LoadProviderAsync(seed.Provider.Id);
        Assert.Equal((providerBefore.Version, providerBefore.LastEstimateNumber), (providerAfter.Version, providerAfter.LastEstimateNumber));
        var (_, again) = await CreateAsync(seed.Provider.Id, seed.JobId, Valve);
        Assert.Equal("E-0002", again.Number);
    }

    [Fact]
    public async Task An_edit_and_a_delete_read_before_another_edit_was_saved_are_changed_elsewhere_and_save_nothing()
    {
        var seed = await SeedAsync();
        var (_, estimate) = await CreateAsync(seed.Provider.Id, seed.JobId, Valve);
        await using var staleEdit = await CreateContextAsync(seed.Provider.Id);
        await using var staleDelete = await CreateContextAsync(seed.Provider.Id);
        var editRepository = new EstimateRepository(staleEdit);
        var deleteRepository = new EstimateRepository(staleDelete);
        var forEdit = (await editRepository.FindAsync(estimate.Id, CancellationToken.None))!;
        var forDelete = (await deleteRepository.FindAsync(estimate.Id, CancellationToken.None))!;

        await using (var winner = await CreateContextAsync(seed.Provider.Id))
        {
            var repository = new EstimateRepository(winner);
            var provider = (await new ProviderRepository(winner).FindAsync(seed.Provider.Id, CancellationToken.None))!;
            var stored = (await repository.FindAsync(estimate.Id, CancellationToken.None))!;
            stored.Update(provider, DateTimeOffset.UtcNow, [Labor]);
            Assert.Equal(EstimateSaveResult.Saved, await repository.SaveChangesAsync(CancellationToken.None));
        }

        var providerOfEdit = (await new ProviderRepository(staleEdit).FindAsync(seed.Provider.Id, CancellationToken.None))!;
        forEdit.Update(providerOfEdit, DateTimeOffset.UtcNow, [Valve with { Name = "Lost" }]);
        deleteRepository.Remove(forDelete);

        Assert.Equal(EstimateSaveResult.ChangedElsewhere, await editRepository.SaveChangesAsync(CancellationToken.None));
        Assert.Equal(EstimateSaveResult.ChangedElsewhere, await deleteRepository.SaveChangesAsync(CancellationToken.None));
        Assert.Empty(staleEdit.ChangeTracker.Entries());
        Assert.Empty(staleDelete.ChangeTracker.Entries());
        var read = (await ReadAsync(seed.Provider.Id, estimate.Id))!;
        Assert.Equal(1, read.Version);
        Assert.Equal(["Labor"], read.Items.Select(item => item.Name));
    }

    [Fact]
    public async Task An_edit_and_a_delete_read_before_the_Job_was_canceled_are_changed_elsewhere_and_the_Estimate_stays_Canceled()
    {
        var seed = await SeedAsync();
        var (_, estimate) = await CreateAsync(seed.Provider.Id, seed.JobId, Valve);
        await using var staleEdit = await CreateContextAsync(seed.Provider.Id);
        await using var staleDelete = await CreateContextAsync(seed.Provider.Id);
        var editRepository = new EstimateRepository(staleEdit);
        var deleteRepository = new EstimateRepository(staleDelete);
        var forEdit = (await editRepository.FindAsync(estimate.Id, CancellationToken.None))!;
        var forDelete = (await deleteRepository.FindAsync(estimate.Id, CancellationToken.None))!;
        var providerOfEdit = (await new ProviderRepository(staleEdit).FindAsync(seed.Provider.Id, CancellationToken.None))!;

        // The winner changes only the status and the Version of the Estimate; its Line items are untouched.
        await ChangeJobAsync(seed.Provider.Id, seed.JobId, job => job.Cancel(new DateOnly(2026, 12, 1), TestDocumentDetails.Any));

        forEdit.Update(providerOfEdit, DateTimeOffset.UtcNow, [Labor]);
        deleteRepository.Remove(forDelete);

        Assert.Equal(EstimateSaveResult.ChangedElsewhere, await editRepository.SaveChangesAsync(CancellationToken.None));
        Assert.Equal(EstimateSaveResult.ChangedElsewhere, await deleteRepository.SaveChangesAsync(CancellationToken.None));
        var read = (await ReadAsync(seed.Provider.Id, estimate.Id))!;
        Assert.Equal((EstimateStatus.Canceled, 1), (read.Status, read.Version));
        Assert.Equal(["Valve"], read.Items.Select(item => item.Name));
        Assert.Equal(1, await CountEstimatesAsync(seed.Provider.Id));
    }

    private static (string? LogoUrl, string? BusinessName, string Phones, string? Address) Company(EstimateDetails? estimate) =>
        (estimate!.Company.LogoUrl, estimate.Company.BusinessName, string.Join(",", estimate.Company.Phones), estimate.Company.Address);

    // Reads the Provider, the Job and the Customer into one context and adds the Estimate, without saving.
    private static async Task<Prepared> PrepareAsync(Guid providerId, Guid jobId, params EstimateLineItemInput[] items)
    {
        var dbContext = await CreateContextAsync(providerId);
        var repository = new EstimateRepository(dbContext);
        var provider = (await new ProviderRepository(dbContext).FindAsync(providerId, CancellationToken.None))!;
        var job = (await new JobRepository(dbContext).FindAsync(jobId, CancellationToken.None))!;
        var customer = (await new CustomerRepository(dbContext).FindAsync(job.CustomerId, CancellationToken.None))!;
        repository.Add(Estimate.Create(provider, job, customer, DateTimeOffset.UtcNow, items.Length == 0 ? [Valve] : items));
        return new Prepared(dbContext, repository.SaveChangesAsync);
    }

    private static async Task<(EstimateSaveResult Result, Estimate Estimate)> CreateAsync(Guid providerId, Guid jobId, params EstimateLineItemInput[] items)
    {
        await using var dbContext = await CreateContextAsync(providerId);
        var repository = new EstimateRepository(dbContext);
        var provider = (await new ProviderRepository(dbContext).FindAsync(providerId, CancellationToken.None))!;
        var job = (await new JobRepository(dbContext).FindAsync(jobId, CancellationToken.None))!;
        var customer = (await new CustomerRepository(dbContext).FindAsync(job.CustomerId, CancellationToken.None))!;
        var estimate = Estimate.Create(provider, job, customer, DateTimeOffset.UtcNow, items);
        repository.Add(estimate);
        return (await repository.SaveChangesAsync(CancellationToken.None), estimate);
    }

    private static async Task<EstimateDetails?> ReadAsync(Guid providerId, Guid estimateId, TimeProvider? clock = null)
    {
        await using var dbContext = await CreateContextAsync(providerId);
        var reader = new EstimateReader(dbContext, new FakeFileStorage(), LinkBuilder, clock ?? TimeProvider.System);
        return await reader.GetAsync(estimateId, CancellationToken.None);
    }

    private static async Task<Application.Jobs.JobDetails?> ReadJobAsync(Guid providerId, Guid jobId)
    {
        await using var dbContext = await CreateContextAsync(providerId);
        return await new JobRepository(dbContext).GetAsync(jobId, CancellationToken.None);
    }

    private static async Task ChangeJobAsync(Guid providerId, Guid jobId, Action<Job> change)
    {
        await using var dbContext = await CreateContextAsync(providerId);
        var repository = new JobRepository(dbContext);
        var job = (await repository.FindAsync(jobId, CancellationToken.None))!;
        change(job);
        Assert.True(await repository.SaveChangesAsync(CancellationToken.None));
    }

    private static async Task<Job> LoadJobAsync(Guid providerId, Guid jobId)
    {
        await using var dbContext = await CreateContextAsync(providerId);
        return await dbContext.Jobs.AsNoTracking().SingleAsync(job => job.Id == jobId);
    }

    private static async Task<Provider> LoadProviderAsync(Guid providerId)
    {
        await using var dbContext = await CreateContextAsync(providerId);
        return await dbContext.Providers.AsNoTracking().SingleAsync(provider => provider.Id == providerId);
    }

    private static async Task<int> CountEstimatesAsync(Guid providerId)
    {
        await using var dbContext = await CreateContextAsync(currentProviderId: null);
        return await dbContext.Database
            .SqlQuery<int>($"SELECT COUNT(*) AS [Value] FROM Estimates WHERE ProviderId = {providerId}")
            .SingleAsync();
    }

    private static async Task<int> CountLineItemsAsync(Guid estimateId)
    {
        await using var dbContext = await CreateContextAsync(currentProviderId: null);
        return await dbContext.Database
            .SqlQuery<int>($"SELECT COUNT(*) AS [Value] FROM EstimateLineItems WHERE EstimateId = {estimateId}")
            .SingleAsync();
    }

    private static async Task<AppDbContext> CreateContextAsync(Guid? currentProviderId)
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseSqlServer(await SqlServerTestDatabase.GetConnectionStringAsync())
            .Options;
        ICurrentProvider currentProvider = currentProviderId is { } id ? new FixedCurrentProvider(id) : NoCurrentProvider.Instance;
        return new AppDbContext(options, currentProvider);
    }

    /// <summary>A new user with a Provider with a profile and a logo, a Customer and a Job. The database is shared, so the rows are unique to the test.</summary>
    private static async Task<Seed> SeedAsync(TaxSettings? tax = null)
    {
        await using var dbContext = await CreateContextAsync(currentProviderId: null);
        var email = $"estimates.{Guid.NewGuid():N}@example.com";
        var user = new ApplicationUser
        {
            UserName = email,
            NormalizedUserName = email.ToUpperInvariant(),
            Email = email,
            NormalizedEmail = email.ToUpperInvariant(),
        };
        var provider = Provider.Create(user.Id, DateTimeOffset.UtcNow, Chicago);
        provider.UpdateProfile("Acme Plumbing", ["5552223333"], "1 Shop Rd", null);
        provider.UpdateTaxAndTimeZone(tax ?? TaxSettings.Create("Sales tax", 8.875m), Chicago);
        var logoBlobName = $"{provider.Id}/logo.png";
        provider.SetLogo(logoBlobName);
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
        return new Seed(provider, customer.Id, await SaveJobAsync(provider.Id, customer.Id), logoBlobName);
    }

    private static async Task ChangeTaxAsync(Guid providerId, TaxSettings tax)
    {
        await using var dbContext = await CreateContextAsync(providerId);
        var provider = (await new ProviderRepository(dbContext).FindAsync(providerId, CancellationToken.None))!;
        provider.UpdateTaxAndTimeZone(tax, Chicago);
        Assert.True(await new ProviderRepository(dbContext).SaveChangesAsync(CancellationToken.None));
    }

    private static async Task<Guid> SaveJobAsync(Guid providerId, Guid customerId)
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

    private sealed record MoneyRow(string? TaxName, decimal? TaxRate, decimal Subtotal, decimal? Tax, decimal Total);

    private sealed record Seed(Provider Provider, Guid CustomerId, Guid JobId, string LogoBlobName);

    // A context with changes made and not saved yet, and the save of the repository that made them.
    private sealed class Prepared(AppDbContext dbContext, Func<CancellationToken, Task<EstimateSaveResult>> save) : IAsyncDisposable
    {
        public Task<EstimateSaveResult> SaveAsync() => save(CancellationToken.None);

        public IReadOnlyList<object> TrackedEntries => [.. dbContext.ChangeTracker.Entries()];

        public ValueTask DisposeAsync() => dbContext.DisposeAsync();
    }

    private sealed record FixedCurrentProvider(Guid? ProviderId) : ICurrentProvider;
}