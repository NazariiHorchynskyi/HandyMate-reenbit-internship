using ServiceProvider.Application.Jobs;

namespace ServiceProvider.Application.Tests.Jobs;

/// <summary>
/// The field rules of a Visit that is added or changed, one error code per rule (Story 3.3, Design Note 3.3-T1a/T1b,
/// section 4.2). The errors name the plain fields (<c>date</c>), not <c>visits[0].date</c>.
/// </summary>
public sealed class VisitValidatorTests
{
    // U+2028 (Unicode line separator): a line break that is neither CR nor LF.
    private const string LineSeparator = "\u2028";

    private static readonly DateOnly Today = new(2026, 11, 25);

    // Noon on Today in the Provider's time zone: what the handler passes as the local time now.
    private static readonly DateTime Now = Today.ToDateTime(new TimeOnly(12, 0));

    [Fact]
    public void A_valid_Visit_has_no_errors()
    {
        Assert.Empty(VisitValidator.Validate(Visit(), Now));
    }

    [Fact]
    public void A_Visit_without_a_date_is_date_required()
    {
        Assert.Equal(
            [new JobError(JobErrorCodes.VisitDateRequired, "date")],
            VisitValidator.Validate(Visit() with { Date = null }, Now));
    }

    [Fact]
    public void A_Visit_without_a_start_time_is_start_time_required()
    {
        Assert.Equal(
            [new JobError(JobErrorCodes.VisitStartTimeRequired, "startTime")],
            VisitValidator.Validate(Visit() with { StartTime = null }, Now));
    }

    [Fact]
    public void A_Visit_without_an_end_time_is_end_time_required()
    {
        Assert.Equal(
            [new JobError(JobErrorCodes.VisitEndTimeRequired, "endTime")],
            VisitValidator.Validate(Visit() with { EndTime = null }, Now));
    }

    [Fact]
    public void A_Visit_without_a_purpose_is_purpose_required()
    {
        Assert.Equal(
            [new JobError(JobErrorCodes.VisitPurposeRequired, "purpose")],
            VisitValidator.Validate(Visit() with { Purpose = null }, Now));
    }

    [Fact]
    public void An_end_time_equal_to_the_start_time_is_end_not_after_start()
    {
        Assert.Equal(
            [new JobError(JobErrorCodes.VisitEndNotAfterStart, "endTime")],
            VisitValidator.Validate(Visit() with { StartTime = new TimeOnly(9, 0), EndTime = new TimeOnly(9, 0) }, Now));
    }

    // An earlier end means the next day (Design Note 3.3-T1b, decision A1).
    [Fact]
    public void A_Visit_from_11_PM_to_1_AM_is_valid()
    {
        Assert.Empty(VisitValidator.Validate(Visit() with { StartTime = new TimeOnly(23, 0), EndTime = new TimeOnly(1, 0) }, Now));
    }

    // No 23-hour limit (Design Note 3.3-T1b, decision 8).
    [Fact]
    public void A_Visit_from_9_AM_to_8_59_AM_is_valid()
    {
        Assert.Empty(VisitValidator.Validate(Visit() with { StartTime = new TimeOnly(9, 0), EndTime = new TimeOnly(8, 59) }, Now));
    }

    [Fact]
    public void A_purpose_of_100_characters_is_valid()
    {
        Assert.Empty(VisitValidator.Validate(Visit() with { Purpose = "  " + new string('p', 100) + " " }, Now));
    }

    [Fact]
    public void A_purpose_of_101_characters_is_purpose_too_long()
    {
        Assert.Equal(
            [new JobError(JobErrorCodes.VisitPurposeTooLong, "purpose")],
            VisitValidator.Validate(Visit() with { Purpose = new string('p', 101) }, Now));
    }

    [Fact]
    public void A_purpose_of_spaces_only_is_purpose_required()
    {
        Assert.Equal(
            [new JobError(JobErrorCodes.VisitPurposeRequired, "purpose")],
            VisitValidator.Validate(Visit() with { Purpose = "   " }, Now));
    }

    [Fact]
    public void A_line_break_in_the_purpose_is_purpose_invalid()
    {
        Assert.Equal(
            [new JobError(JobErrorCodes.VisitPurposeInvalid, "purpose")],
            VisitValidator.Validate(Visit() with { Purpose = "Inspect" + LineSeparator + "the leak" }, Now));
    }

    [Fact]
    public void A_date_before_today_is_date_in_past()
    {
        Assert.Equal(
            [new JobError(JobErrorCodes.VisitDateInPast, "date")],
            VisitValidator.Validate(Visit() with { Date = Today.AddDays(-1) }, Now));
    }

    [Fact]
    public void Today_is_a_valid_date()
    {
        Assert.Empty(VisitValidator.Validate(Visit() with { Date = Today }, Now));
    }

    [Fact]
    public void Every_broken_field_has_its_error_at_once_in_the_order_date_start_end_purpose()
    {
        Assert.Equal(
            [
                new JobError(JobErrorCodes.VisitDateInPast, "date"),
                new JobError(JobErrorCodes.VisitEndNotAfterStart, "endTime"),
                new JobError(JobErrorCodes.VisitPurposeTooLong, "purpose"),
            ],
            VisitValidator.Validate(
                new VisitCardInput(Today.AddDays(-1), new TimeOnly(14, 0), new TimeOnly(14, 0), new string('p', 101)),
                Now));
        Assert.Equal(
            [
                new JobError(JobErrorCodes.VisitDateRequired, "date"),
                new JobError(JobErrorCodes.VisitStartTimeRequired, "startTime"),
                new JobError(JobErrorCodes.VisitEndTimeRequired, "endTime"),
                new JobError(JobErrorCodes.VisitPurposeRequired, "purpose"),
            ],
            VisitValidator.Validate(new VisitCardInput(null, null, null, null), Now));
    }

    // Design Note 3.3-T1b, decisions D1 and E1: a Visit that would already be over is date_in_past.
    [Theory]
    [InlineData(0, 59, true)]
    [InlineData(1, 0, false)]
    public void A_Visit_from_11_PM_to_1_AM_yesterday_is_valid_until_1_AM(int hour, int minute, bool valid)
    {
        var visit = Visit() with { Date = Today.AddDays(-1), StartTime = new TimeOnly(23, 0), EndTime = new TimeOnly(1, 0) };

        JobError[] expected = valid ? [] : [new JobError(JobErrorCodes.VisitDateInPast, "date")];

        Assert.Equal(expected, VisitValidator.Validate(visit, Today.ToDateTime(new TimeOnly(hour, minute))));
    }

    [Fact]
    public void A_Visit_within_one_day_is_valid_until_midnight_after_its_day_and_date_in_past_from_then()
    {
        var visit = Visit() with { Date = Today.AddDays(-1), StartTime = new TimeOnly(9, 0), EndTime = new TimeOnly(10, 0) };
        var midnight = Today.ToDateTime(TimeOnly.MinValue);

        Assert.Empty(VisitValidator.Validate(visit, midnight.AddMinutes(-1)));
        Assert.Equal([new JobError(JobErrorCodes.VisitDateInPast, "date")], VisitValidator.Validate(visit, midnight));
    }

    [Fact]
    public void The_last_calendar_day_is_a_valid_date()
    {
        Assert.Empty(VisitValidator.Validate(Visit() with { Date = DateOnly.MaxValue }, Now));
    }

    // Without an end time the Visit from yesterday may still run past midnight, so its date is not refused.
    [Fact]
    public void Yesterday_without_an_end_time_is_only_end_time_required()
    {
        Assert.Equal(
            [new JobError(JobErrorCodes.VisitEndTimeRequired, "endTime")],
            VisitValidator.Validate(Visit() with { Date = Today.AddDays(-1), EndTime = null }, Now));
    }

    [Fact]
    public void Two_days_ago_without_an_end_time_is_date_in_past_and_end_time_required()
    {
        Assert.Equal(
            [
                new JobError(JobErrorCodes.VisitDateInPast, "date"),
                new JobError(JobErrorCodes.VisitEndTimeRequired, "endTime"),
            ],
            VisitValidator.Validate(Visit() with { Date = Today.AddDays(-2), EndTime = null }, Now));
    }

    private static VisitCardInput Visit() => new(Today.AddDays(1), new TimeOnly(9, 0), new TimeOnly(11, 30), "Inspect the leak");
}