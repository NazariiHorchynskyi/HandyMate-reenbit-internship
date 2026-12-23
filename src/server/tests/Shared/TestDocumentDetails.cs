using ServiceProvider.Domain.Estimates;

namespace ServiceProvider.Tests.Shared;

/// <summary>The details an approval, a payment or a cancel keeps (BUG-054), for tests that don't look at them.</summary>
internal static class TestDocumentDetails
{
    public static readonly DocumentDetails Any = new("Fix kitchen sink", "12 Oak St, Austin, TX 78701", "Test Customer", "5552345678");
}