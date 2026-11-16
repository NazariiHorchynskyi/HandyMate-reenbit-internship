using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

using NSubstitute;

using ServiceProvider.Application.Providers;
using ServiceProvider.Domain.Providers;
using ServiceProvider.Infrastructure.Identity;
using ServiceProvider.Infrastructure.Persistence;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Infrastructure.Tests.Persistence;

/// <summary>
/// <see cref="ProviderRepository"/> and <see cref="ProviderReader"/> on the test SQL Server container
/// (<see cref="SqlServerTestDatabase"/>): isolation, the phone rows and the edit-conflict version (Design Note 1.5-T1).
/// </summary>
public sealed class ProviderRepositoryTests
{
    [Fact]
    public async Task FindAsync_finds_the_own_Provider_and_not_another_one()
    {
        var providerA = await SeedProviderAsync();
        var providerB = await SeedProviderAsync();

        await using var asA = await CreateContextAsync(providerA.Id);
        var repository = new ProviderRepository(asA);

        Assert.Equal(providerA.Id, (await repository.FindAsync(providerA.Id, CancellationToken.None))?.Id);
        Assert.Null(await repository.FindAsync(providerB.Id, CancellationToken.None));
        Assert.Null(await repository.FindAsync(Guid.NewGuid(), CancellationToken.None));
    }

    [Fact]
    public async Task Saved_phones_are_rows_with_Position_in_the_order_they_were_sent_and_the_address_is_saved_cleaned_up()
    {
        var seeded = await SeedProviderAsync();

        await using (var dbContext = await CreateContextAsync(seeded.Id))
        {
            var repository = new ProviderRepository(dbContext);
            var provider = (await repository.FindAsync(seeded.Id, CancellationToken.None))!;
            provider.UpdateProfile("Ace", ["5559998888", "5552345678"], "  12  Main St,\tApt 4 ", null);
            Assert.True(await repository.SaveChangesAsync(CancellationToken.None));
        }

        Assert.Equal([(0, "5559998888"), (1, "5552345678")], await ReadPhoneRowsAsync(seeded.Id));
        Assert.Equal("12 Main St, Apt 4", await ReadAddressColumnAsync(seeded.Id));
    }

    [Fact]
    public async Task A_reorder_keeps_the_new_order_and_a_shorter_list_deletes_the_extra_row()
    {
        var seeded = await SeedProviderAsync();
        await UpdateAsync(seeded.Id, ["5552345678", "5553456789"]);

        await UpdateAsync(seeded.Id, ["5553456789", "5552345678"]);
        Assert.Equal([(0, "5553456789"), (1, "5552345678")], await ReadPhoneRowsAsync(seeded.Id));

        await UpdateAsync(seeded.Id, ["5552345678"]);
        Assert.Equal([(0, "5552345678")], await ReadPhoneRowsAsync(seeded.Id));
    }

    [Fact]
    public async Task An_edit_without_an_address_clears_the_column()
    {
        var seeded = await SeedProviderAsync();
        await UpdateAsync(seeded.Id, ["5552345678"], "12 Main St");

        await UpdateAsync(seeded.Id, ["5552345678"], "   ");

        Assert.Null(await ReadAddressColumnAsync(seeded.Id));
    }

    [Fact]
    public async Task Reader_returns_the_saved_profile_with_the_phones_in_order()
    {
        var seeded = await SeedProviderAsync();
        await UpdateAsync(seeded.Id, ["5559998888", "5552345678"], " 12 O'Brien St,  Apt 4 ");

        await using var dbContext = await CreateContextAsync(seeded.Id);
        var profile = (await new ProviderReader(dbContext, new FakeFileStorage()).FindAsync(seeded.Id, CancellationToken.None))!;

        Assert.Equal("Ace", profile.BusinessName);
        Assert.Equal(["5559998888", "5552345678"], profile.Phones);
        Assert.Equal("12 O'Brien St, Apt 4", profile.Address);
        Assert.Equal(1, profile.Version);
        Assert.True(profile.ReadyToSend);
    }

    [Fact]
    public async Task Reader_returns_a_new_Provider_as_an_empty_profile()
    {
        var seeded = await SeedProviderAsync();

        await using var dbContext = await CreateContextAsync(seeded.Id);
        var profile = (await new ProviderReader(dbContext, new FakeFileStorage()).FindAsync(seeded.Id, CancellationToken.None))!;

        Assert.Null(profile.BusinessName);
        Assert.Empty(profile.Phones);
        Assert.Null(profile.Address);
        Assert.Equal(0, profile.Version);
        Assert.False(profile.ReadyToSend);
    }

    [Fact]
    public async Task A_save_after_another_save_of_existing_rows_returns_false()
    {
        // Only UPDATEs: the Provider UPDATE matches no row (WHERE Version = @loaded), a concurrency exception.
        var seeded = await SeedProviderAsync();
        await UpdateAsync(seeded.Id, ["5552345678"]);
        await using var first = await CreateContextAsync(seeded.Id);
        await using var second = await CreateContextAsync(seeded.Id);
        var firstRepository = new ProviderRepository(first);
        var secondRepository = new ProviderRepository(second);
        var firstCopy = (await firstRepository.FindAsync(seeded.Id, CancellationToken.None))!;
        var secondCopy = (await secondRepository.FindAsync(seeded.Id, CancellationToken.None))!;

        firstCopy.UpdateProfile("First", ["5553456789"], null, null);
        Assert.True(await firstRepository.SaveChangesAsync(CancellationToken.None));
        secondCopy.UpdateProfile("Second", ["5554567890"], null, null);
        Assert.False(await secondRepository.SaveChangesAsync(CancellationToken.None));

        Assert.Equal([(0, "5553456789")], await ReadPhoneRowsAsync(seeded.Id));
        Assert.Equal(2, (await secondRepository.FindAsync(seeded.Id, CancellationToken.None))!.Version);
    }

    [Fact]
    public async Task A_save_after_another_save_returns_false_and_the_next_load_reads_the_latest_data()
    {
        // Both add the first phone: the second INSERT of (ProviderId, 0) can fail before its Provider UPDATE runs.
        var seeded = await SeedProviderAsync();
        await using var first = await CreateContextAsync(seeded.Id);
        await using var second = await CreateContextAsync(seeded.Id);
        var firstRepository = new ProviderRepository(first);
        var secondRepository = new ProviderRepository(second);
        var firstCopy = (await firstRepository.FindAsync(seeded.Id, CancellationToken.None))!;
        var secondCopy = (await secondRepository.FindAsync(seeded.Id, CancellationToken.None))!;

        firstCopy.UpdateProfile("First", ["5552345678"], null, null);
        Assert.True(await firstRepository.SaveChangesAsync(CancellationToken.None));
        secondCopy.UpdateProfile("Second", ["5553456789", "5554567890"], null, null);
        Assert.False(await secondRepository.SaveChangesAsync(CancellationToken.None));

        // Nothing of the second save reached the database, and the second context reads the row as it is now.
        Assert.Equal([(0, "5552345678")], await ReadPhoneRowsAsync(seeded.Id));
        var reloaded = (await secondRepository.FindAsync(seeded.Id, CancellationToken.None))!;
        Assert.NotSame(secondCopy, reloaded);
        Assert.Equal("First", reloaded.BusinessName);
        Assert.Equal(1, reloaded.Version);
    }

    [Fact]
    public async Task A_database_error_that_is_not_a_conflict_is_thrown_and_saves_nothing()
    {
        var seeded = await SeedProviderAsync();
        await UpdateAsync(seeded.Id, ["5552345678"]);

        await using (var dbContext = await CreateContextAsync(seeded.Id))
        {
            var repository = new ProviderRepository(dbContext);
            var provider = (await repository.FindAsync(seeded.Id, CancellationToken.None))!;
            provider.UpdateProfile("Other", ["5553456789"], null, null);
            // Longer than the varchar(10) column: the database refuses it, while the stored Version is unchanged.
            dbContext.Entry(provider.Phones[0]).Property(phone => phone.Number).CurrentValue = "55534567890";

            await Assert.ThrowsAsync<DbUpdateException>(() => repository.SaveChangesAsync(CancellationToken.None));
        }

        Assert.Equal([(0, "5552345678")], await ReadPhoneRowsAsync(seeded.Id));
        await using var check = await CreateContextAsync(seeded.Id);
        var stored = (await new ProviderRepository(check).FindAsync(seeded.Id, CancellationToken.None))!;
        Assert.Equal("Ace", stored.BusinessName);
        Assert.Equal(1, stored.Version);
    }

    [Fact]
    public async Task A_saved_logo_is_one_column_and_the_reader_returns_its_link_and_the_next_version()
    {
        var seeded = await SeedProviderAsync();
        var blobName = $"{seeded.Id}/{Guid.NewGuid()}.png";

        await using (var dbContext = await CreateContextAsync(seeded.Id))
        {
            var repository = new ProviderRepository(dbContext);
            var provider = (await repository.FindAsync(seeded.Id, CancellationToken.None))!;
            provider.SetLogo(blobName);
            Assert.True(await repository.SaveChangesAsync(CancellationToken.None));
        }

        Assert.Equal(blobName, await ReadLogoColumnAsync(seeded.Id));
        await using var check = await CreateContextAsync(seeded.Id);
        var profile = (await new ProviderReader(check, new FakeFileStorage()).FindAsync(seeded.Id, CancellationToken.None))!;
        Assert.Equal($"{FakeFileStorage.LinkPrefix}logos/{blobName}?sig=fake", profile.LogoUrl);
        Assert.Equal(1, profile.Version);
    }

    [Fact]
    public async Task Another_Providers_logo_is_not_readable_and_the_reader_signs_nothing_for_a_Provider_without_one()
    {
        var withLogo = await SeedProviderAsync();
        var without = await SeedProviderAsync();
        await using (var dbContext = await CreateContextAsync(withLogo.Id))
        {
            var repository = new ProviderRepository(dbContext);
            var provider = (await repository.FindAsync(withLogo.Id, CancellationToken.None))!;
            provider.SetLogo($"{withLogo.Id}/{Guid.NewGuid()}.jpg");
            Assert.True(await repository.SaveChangesAsync(CancellationToken.None));
        }

        var storage = Substitute.For<IFileStorage>();
        await using var asOther = await CreateContextAsync(without.Id);
        var reader = new ProviderReader(asOther, storage);

        Assert.Null(await reader.FindAsync(withLogo.Id, CancellationToken.None));
        Assert.Null((await reader.FindAsync(without.Id, CancellationToken.None))!.LogoUrl);
        await storage.DidNotReceiveWithAnyArgs().GetReadUrlAsync(default!, default!, default);
    }

    [Fact]
    public async Task A_logo_save_after_another_save_returns_false_and_stores_nothing()
    {
        var seeded = await SeedProviderAsync();
        await using var first = await CreateContextAsync(seeded.Id);
        await using var second = await CreateContextAsync(seeded.Id);
        var firstRepository = new ProviderRepository(first);
        var secondRepository = new ProviderRepository(second);
        var firstCopy = (await firstRepository.FindAsync(seeded.Id, CancellationToken.None))!;
        var secondCopy = (await secondRepository.FindAsync(seeded.Id, CancellationToken.None))!;

        firstCopy.SetLogo($"{seeded.Id}/first.png");
        Assert.True(await firstRepository.SaveChangesAsync(CancellationToken.None));
        secondCopy.SetLogo($"{seeded.Id}/second.png");
        Assert.False(await secondRepository.SaveChangesAsync(CancellationToken.None));

        Assert.Equal($"{seeded.Id}/first.png", await ReadLogoColumnAsync(seeded.Id));
    }

    /// <summary>The Providers.LogoBlobName column as stored, read with plain SQL.</summary>
    private static async Task<string?> ReadLogoColumnAsync(Guid providerId)
    {
        await using var connection = new SqlConnection(await SqlServerTestDatabase.GetConnectionStringAsync());
        await connection.OpenAsync();
        await using var command = new SqlCommand("SELECT LogoBlobName FROM Providers WHERE Id = @providerId", connection);
        command.Parameters.AddWithValue("@providerId", providerId);

        return await command.ExecuteScalarAsync() is string name ? name : null;
    }

    private static async Task UpdateAsync(Guid providerId, string[] phones, string? address = null)
    {
        await using var dbContext = await CreateContextAsync(providerId);
        var repository = new ProviderRepository(dbContext);
        var provider = (await repository.FindAsync(providerId, CancellationToken.None))!;
        provider.UpdateProfile("Ace", phones, address, null);
        Assert.True(await repository.SaveChangesAsync(CancellationToken.None));
    }

    /// <summary>The Providers.Address column as stored, read with plain SQL.</summary>
    private static async Task<string?> ReadAddressColumnAsync(Guid providerId)
    {
        await using var connection = new SqlConnection(await SqlServerTestDatabase.GetConnectionStringAsync());
        await connection.OpenAsync();
        await using var command = new SqlCommand("SELECT Address FROM Providers WHERE Id = @providerId", connection);
        command.Parameters.AddWithValue("@providerId", providerId);

        return await command.ExecuteScalarAsync() is string address ? address : null;
    }

    /// <summary>The ProviderPhones rows as stored, read with plain SQL.</summary>
    private static async Task<List<(int Position, string Number)>> ReadPhoneRowsAsync(Guid providerId)
    {
        await using var connection = new SqlConnection(await SqlServerTestDatabase.GetConnectionStringAsync());
        await connection.OpenAsync();
        await using var command = new SqlCommand(
            "SELECT Position, Number FROM ProviderPhones WHERE ProviderId = @providerId ORDER BY Position",
            connection);
        command.Parameters.AddWithValue("@providerId", providerId);

        var rows = new List<(int, string)>();
        await using var reader = await command.ExecuteReaderAsync();
        while (await reader.ReadAsync())
        {
            rows.Add((reader.GetInt32(0), reader.GetString(1)));
        }

        return rows;
    }

    private static async Task<AppDbContext> CreateContextAsync(Guid? currentProviderId)
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseSqlServer(await SqlServerTestDatabase.GetConnectionStringAsync())
            .Options;
        ICurrentProvider currentProvider = currentProviderId is { } id ? new FixedCurrentProvider(id) : NoCurrentProvider.Instance;
        return new AppDbContext(options, currentProvider);
    }

    /// <summary>A new user with a Provider. The database is shared, so the rows are unique to the test.</summary>
    private static async Task<Provider> SeedProviderAsync()
    {
        await using var dbContext = await CreateContextAsync(currentProviderId: null);
        var email = $"repository.{Guid.NewGuid():N}@example.com";
        var user = new ApplicationUser
        {
            UserName = email,
            NormalizedUserName = email.ToUpperInvariant(),
            Email = email,
            NormalizedEmail = email.ToUpperInvariant(),
        };
        var provider = Provider.Create(user.Id, DateTimeOffset.UtcNow, "America/Chicago");
        dbContext.Users.Add(user);
        dbContext.Providers.Add(provider);
        await dbContext.SaveChangesAsync();
        return provider;
    }

    private sealed record FixedCurrentProvider(Guid? ProviderId) : ICurrentProvider;
}