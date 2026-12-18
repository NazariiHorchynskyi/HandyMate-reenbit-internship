namespace ServiceProvider.Application.Realtime;

/// <summary>Which kind of document a <c>VersionChanged</c> hint is about (Story 6.7, live updates T1).</summary>
public enum RealtimeDocumentKind
{
    Estimate,
    Invoice,
}