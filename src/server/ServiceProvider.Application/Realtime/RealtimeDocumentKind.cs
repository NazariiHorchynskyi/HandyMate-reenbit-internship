namespace ServiceProvider.Application.Realtime;

/// <summary>Which kind of document a live-update hint is about (Story 6.7, live updates T1 and T3).</summary>
public enum RealtimeDocumentKind
{
    Estimate,
    Invoice,
}