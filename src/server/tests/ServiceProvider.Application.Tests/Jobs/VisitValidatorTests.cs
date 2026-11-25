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

    [Fact]
    public void A_valid_Visit_has_no_errors()
    {
        Assert.Empty(VisitValidator.Validate(Visit(), Today));
    }

    [Fact]
    public void A_Visit_without_a_date_is_date_required()
    {
        Assert.Equal(
            [new JobError(JobErrorCodes.VisitDateRequired, "date")],
            VisitValidator.Validate(Visit() with { Date = null }, Today));
    }

    [Fact]
    public void A_Visit_without_a_start_time_is_start_time_required()
    {
        Assert.Equal(
            [new JobError(JobErrorCodes.VisitStartTimeRequired, "startTime")],
            VisitValidator.Validate(Visit() with { StartTime = null }, Today));
    }

    [Fact]
    public void A_Visit_without_an_end_time_is_end_time_required()
    {
        Assert.Equal(
            [new JobError(JobErrorCodes.VisitEndTimeRequired, "endTime")],
            VisitValidator.Validate(Visit() with { EndTime = null }, Today));
    }

    [Fact]
    public void A_Visit_without_a_purpose_is_purpose_required()
    {
        Assert.Equal(
            [new JobError(JobErrorCodes.VisitPurposeRequired, "purpose")],
            VisitValidator.Validate(Visit() with { Purpose = null }, Today));
    }

    [Fact]
    public void An_end_time_equal_to_the_start_time_is_end_not_after_start()
    {
        Assert.Equal(
            [new JobError(JobErrorCodes.VisitEndNotAfterStart, "endTime")],
            VisitValidator.Validate(Visit() with { StartTime = new TimeOnly(9, 0), EndTime = new TimeOnly(9, 0) }, Today));
    }

    [Fact]
    public void An_end_time_before_the_start_time_is_end_not_after_start()
    {
        Assert.Equal(
            [new JobError(JobErrorCodes.VisitEndNotAfterStart, "endTime")],
            VisitValidator.Validate(Visit() with { StartTime = new TimeOnly(9, 0), EndTime = new TimeOnly(8, 59) }, Today));
    }

    [Fact]
    public void A_purpose_of_100_characters_is_valid()
    {
        Assert.Empty(VisitValidator.Validate(Visit() with { Purpose = "  " + new string('p', 100) + " " }, Today));
    }

    [Fact]
    public void A_purpose_of_101_characters_is_purpose_too_long()
    {
        Assert.Equal(
            [new JobError(JobErrorCodes.VisitPurposeTooLong, "purpose")],
            VisitValidator.Validate(Visit() with { Purpose = new string('p', 101) }, Today));
    }

    [Fact]
    public void A_purpose_of_spaces_only_is_purpose_required()
    {
        Assert.Equal(
            [new JobError(JobErrorCodes.VisitPurposeRequired, "purpose")],
            VisitValidator.Validate(Visit() with { Purpose = "   " }, Today));
    }

    [Fact]
    public void A_line_break_in_the_purpose_is_purpose_invalid()
    {
        Assert.Equal(
            [new JobError(JobErrorCodes.VisitPurposeInvalid, "purpose")],
            VisitValidator.Validate(Visit() with { Purpose = "Inspect" + LineSeparator + "the leak" }, Today));
    }

    [Fact]
    public void A_date_before_today_is_date_in_past()
    {
        Assert.Equal(
            [new JobError(JobErrorCodes.VisitDateInPast, "date")],
            VisitValidator.Validate(Visit() with { Date = Today.AddDays(-1) }, Today));
    }

    [Fact]
    public void Today_is_a_valid_date()
    {
        Assert.Empty(VisitValidator.Validate(Visit() with { Date = Today }, Today));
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
                new VisitCardInput(Today.AddDays(-1), new TimeOnly(14, 0), new TimeOnly(13, 0), new string('p', 101)),
                Today));
        Assert.Equal(
            [
                new JobError(JobErrorCodes.VisitDateRequired, "date"),
                new JobError(JobErrorCodes.VisitStartTimeRequired, "startTime"),
                new JobError(JobErrorCodes.VisitEndTimeRequired, "endTime"),
                new JobError(JobErrorCodes.VisitPurposeRequired, "purpose"),
            ],
            VisitValidator.Validate(new VisitCardInput(null, null, null, null), Today));
    }

    private static VisitCardInput Visit() => new(Today.AddDays(1), new TimeOnly(9, 0), new TimeOnly(11, 30), "Inspect the leak");
}