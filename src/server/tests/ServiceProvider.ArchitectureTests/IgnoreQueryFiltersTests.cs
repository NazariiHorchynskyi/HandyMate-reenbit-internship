using Microsoft.EntityFrameworkCore;

using ServiceProvider.Infrastructure.Persistence;

namespace ServiceProvider.ArchitectureTests;

/// <summary>
/// <c>IgnoreQueryFilters</c> reads past the Provider isolation filter (Design Note 4.10-T1, decision 5), so only these may call it:
/// sign-in and refresh, which find the Provider id of the user who just proved who they are (<c>AccountService</c>, Design
/// Note 1.3-T5); the Customer's link (<c>PublicEstimateReader</c>, <c>PublicEstimateRepository</c>, Stories 4.7 and 4.8; <c>PublicInvoiceReader</c>, <c>PublicInvoiceRepository</c>, Story 5.9); and
/// the email to the Provider when the Customer answers (<c>EstimateAnswerEmailOutbox</c>, Story 4.10). A new caller is a
/// deliberate, reviewed change to this test. The calls are found by <see cref="CallSites"/>.
/// </summary>
public sealed class IgnoreQueryFiltersTests
{
    [Fact]
    public void Only_the_agreed_types_ignore_the_query_filters()
    {
        var persistence = typeof(AppDbContext).Namespace;

        var callers = CallSites.CallersOf(called =>
            called.DeclaringType == typeof(EntityFrameworkQueryableExtensions)
            && called.Name == nameof(EntityFrameworkQueryableExtensions.IgnoreQueryFilters));

        Assert.Equal(
            [
                "ServiceProvider.Infrastructure.Identity.AccountService",
                persistence + ".EstimateAnswerEmailOutbox",
                persistence + ".InvoiceAnswerEmailOutbox",
                persistence + ".PublicEstimateReader",
                persistence + ".PublicEstimateRepository",
                persistence + ".PublicInvoiceReader",
                persistence + ".PublicInvoiceRepository",
            ],
            callers);
    }
}