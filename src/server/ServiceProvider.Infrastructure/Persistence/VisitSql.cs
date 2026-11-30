using System.Linq.Expressions;

using ServiceProvider.Domain.Jobs;

namespace ServiceProvider.Infrastructure.Persistence;

/// <summary>SQL rules about a Visit that more than one reader needs, so they cannot drift apart (Design Note 3.8-T1, decision E).</summary>
internal static class VisitSql
{
    /// <summary>
    /// A Visit is not over while its end (date + end time, a day later when the end is earlier than the start) is after
    /// now: any later day; today, unless it ended at or before now; yesterday's Visit past midnight that is still
    /// running. Older days are always over. The values come from the local now (<see cref="JobRules.NowIn"/>).
    /// </summary>
    /// <param name="today">The local date now.</param>
    /// <param name="yesterday">The day before <paramref name="today"/>.</param>
    /// <param name="time">The local time of day now.</param>
    public static Expression<Func<Visit, bool>> IsNotOver(DateOnly today, DateOnly yesterday, TimeOnly time) =>
        visit => visit.Date > today
            || (visit.Date == today && (visit.EndTime < visit.StartTime || visit.EndTime > time))
            || (visit.Date == yesterday && visit.EndTime < visit.StartTime && visit.EndTime > time);
}