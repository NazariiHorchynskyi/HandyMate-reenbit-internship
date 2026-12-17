using ServiceProvider.Application.Notifications.GetTabNews;

namespace ServiceProvider.Api.Dto;

// The summaries stay on one line on purpose: a line break reaches openapi.json as \r\n on Windows and \n on Linux.
/// <summary>The dots of the Estimates and Invoices screen (Story 6.7), in an object so later tabs do not break the contract.</summary>
/// <param name="Estimates">True when an Estimate answer is later than the last time the Estimates tab was opened.</param>
/// <param name="Invoices">True when an Invoice answer is later than the last time the Invoices tab was opened.</param>
public sealed record TabNewsResponse(bool Estimates, bool Invoices)
{
    public static TabNewsResponse From(TabNews news)
    {
        ArgumentNullException.ThrowIfNull(news);

        return new TabNewsResponse(news.Estimates, news.Invoices);
    }
}