using Microsoft.EntityFrameworkCore;

using ServiceProvider.Application.Providers;
using ServiceProvider.Domain.Estimates;
using ServiceProvider.Infrastructure.Persistence;

namespace ServiceProvider.Infrastructure.Tests.Persistence;

/// <summary>
/// <see cref="AppDbContext.ActAsProvider"/> (Design Note 4.8-T1, decision 1): the one way to write with nobody signed in. It sets
/// the context's Provider, refuses a context with a signed-in Provider and a second, different Provider; the same one again is allowed.
/// </summary>
public sealed class AppDbContextTests
{
    private static readonly Guid ProviderA = Guid.NewGuid();
    private static readonly Guid ProviderB = Guid.NewGuid();

    [Fact]
    public void With_nobody_signed_in_it_sets_the_Provider_of_the_context_and_the_same_one_again_is_allowed()
    {
        using var dbContext = CreateContext(null);

        dbContext.ActAsProvider(ProviderA);
        dbContext.ActAsProvider(ProviderA);

        Assert.Equal(ProviderA, ((IProviderIsolatedContext)dbContext).CurrentProviderId);
    }

    [Fact]
    public void It_throws_when_the_context_already_acts_as_another_Provider_and_keeps_the_first()
    {
        using var dbContext = CreateContext(null);
        dbContext.ActAsProvider(ProviderA);

        Assert.Throws<InvalidOperationException>(() => dbContext.ActAsProvider(ProviderB));

        Assert.Equal(ProviderA, ((IProviderIsolatedContext)dbContext).CurrentProviderId);
    }

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public void It_throws_when_a_Provider_is_signed_in_also_as_the_same_Provider(bool same)
    {
        using var dbContext = CreateContext(ProviderA);

        Assert.Throws<InvalidOperationException>(() => dbContext.ActAsProvider(same ? ProviderA : ProviderB));

        Assert.Equal(ProviderA, ((IProviderIsolatedContext)dbContext).CurrentProviderId);
    }

    [Fact]
    public void An_empty_Provider_id_is_refused()
    {
        using var dbContext = CreateContext(null);

        Assert.Throws<ArgumentException>(() => dbContext.ActAsProvider(Guid.Empty));
        Assert.Null(((IProviderIsolatedContext)dbContext).CurrentProviderId);
    }

    [Fact]
    public void The_Estimate_events_are_mapped_and_isolated_by_Provider()
    {
        using var dbContext = CreateContext(null);

        var entityType = dbContext.Model.FindEntityType(typeof(EstimateEvent));

        Assert.NotNull(entityType);
        Assert.Equal("EstimateEvents", entityType.GetTableName());
        Assert.NotNull(entityType.FindDeclaredQueryFilter(AppDbContext.ProviderIsolationFilter));
    }

    private static AppDbContext CreateContext(Guid? currentProviderId) => new(
        new DbContextOptionsBuilder<AppDbContext>().UseSqlServer("Server=unused;Database=unused").Options,
        currentProviderId is { } id ? new FixedProvider(id) : NoCurrentProvider.Instance);

    private sealed record FixedProvider(Guid? ProviderId) : ICurrentProvider;
}