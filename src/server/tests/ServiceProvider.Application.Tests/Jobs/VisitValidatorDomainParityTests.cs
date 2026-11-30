using ServiceProvider.Application.Jobs;
using ServiceProvider.Domain.Jobs;

namespace ServiceProvider.Application.Tests.Jobs;

/// <summary>
/// The handlers catch only <see cref="VisitRuleException"/>, so <see cref="VisitValidator"/> must refuse every Visit that
/// <see cref="Job.AddVisit"/> and <see cref="Job.UpdateVisit"/> refuse, and the other way round (Story 3.3, Design Note
/// 3.3-T1b). Each edge input is checked on both sides.
/// </summary>
public sealed class VisitValidatorDomainParityTests
{
    private const string Chicago = "America/Chicago";

    // U+2028 (Unicode line separator): a line break that is neither CR nor LF.
    private const string LineSeparator = "\u2028";

    // Created on Nov 20; every Visit below is checked against a local time on Nov 25.
    private static readonly DateTimeOffset CreatedAt = new(2026, 11, 20, 18, 0, 0, TimeSpan.Zero);
    private static readonly DateOnly Today = new(2026, 11, 25);
    private static readonly DateTime Noon = Today.ToDateTime(new TimeOnly(12, 0));
    private static readonly VisitCardInput Tomorrow = new(Today.AddDays(1), new TimeOnly(9, 0), new TimeOnly(10, 0), "Inspect the leak");
    private static readonly VisitCardInput Overnight = new(Today.AddDays(-1), new TimeOnly(23, 0), new TimeOnly(1, 0), "Inspect the leak");

    public static TheoryData<VisitCardInput, DateTime, bool> EdgeInputs => new()
    {
        { Tomorrow with { Purpose = "  " + new string('p', 100) + " " }, Noon, true },
        { Tomorrow with { Purpose = "  " + new string('p', 101) + " " }, Noon, false },
        { Tomorrow with { Purpose = "Inspect" + LineSeparator + "the leak" }, Noon, false },
        { Tomorrow with { Purpose = "   " }, Noon, false },
        { Tomorrow with { EndTime = Tomorrow.StartTime }, Noon, false },
        { Tomorrow with { StartTime = new TimeOnly(23, 0), EndTime = new TimeOnly(1, 0) }, Noon, true },
        { Tomorrow with { StartTime = new TimeOnly(9, 0), EndTime = new TimeOnly(8, 59) }, Noon, true },
        { Overnight, Today.ToDateTime(new TimeOnly(0, 59)), true },
        { Overnight, Today.ToDateTime(new TimeOnly(1, 0)), false },
        { Tomorrow with { Date = DateOnly.MaxValue }, Noon, true },
    };

    [Theory]
    [MemberData(nameof(EdgeInputs))]
    public void The_validator_accepts_exactly_what_AddVisit_and_UpdateVisit_accept(VisitCardInput visit, DateTime localNow, bool valid)
    {
        var input = new VisitInput(visit.Date!.Value, visit.StartTime!.Value, visit.EndTime!.Value, visit.Purpose!);

        Assert.Equal(valid, VisitValidator.Validate(visit, localNow).Count == 0);
        Assert.Equal(valid, Accepts(job => job.AddVisit(input, CreatedAt, localNow)));
        Assert.Equal(valid, Accepts(job => job.UpdateVisit(job.Visits[0].Id, input, localNow)));
    }

    private static bool Accepts(Action<Job> change)
    {
        // A Job with one Visit far ahead, so neither its count nor its lock gets in the way.
        var job = Job.Create(
            Guid.NewGuid(),
            Guid.NewGuid(),
            CreatedAt,
            Chicago,
            null,
            "Fix kitchen sink",
            [new VisitInput(new DateOnly(2027, 1, 4), new TimeOnly(9, 0), new TimeOnly(10, 0), "Check the pump")]);
        try
        {
            change(job);
            return true;
        }
        catch (ArgumentException)
        {
            return false;
        }
    }
}