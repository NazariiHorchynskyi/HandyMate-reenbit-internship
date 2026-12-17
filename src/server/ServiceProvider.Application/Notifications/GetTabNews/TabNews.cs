namespace ServiceProvider.Application.Notifications.GetTabNews;

/// <summary>The dots of the Estimates and Invoices screen (Story 6.7, Design Note 6.7-T1, step 6).</summary>
/// <param name="Estimates">True when an Estimate answer is later than the Estimates tab's saved "opened now" time.</param>
/// <param name="Invoices">True when an Invoice answer is later than the Invoices tab's saved "opened now" time.</param>
public sealed record TabNews(bool Estimates, bool Invoices);