using ServiceProvider.Application.Jobs;

namespace ServiceProvider.Application.Tests.Jobs;

/// <summary>The new Job field rules, one error code per rule (Story 3.1, Design Note 3.1-T1a/T1b, section 4.2).</summary>
public sealed class JobValidatorTests
{
    // U+2028 (Unicode line separator): a line break that is neither CR nor LF.
    private const string LineSeparator = "\u2028";

    // U+0085 (next line) and U+2029 (paragraph separator): the other Unicode line breaks.
    private const string NextLine = "\u0085";
    private const string ParagraphSeparator = "\u2029";

    // U+0301 (combining acute accent): "e" followed by it is one letter, é, once put in Unicode form C.
    private const string CombiningAcute = "\u0301";

    private static readonly Guid CustomerId = Guid.NewGuid();

    [Fact]
    public void A_valid_Job_has_no_errors()
    {
        Assert.Empty(JobValidator.Validate(Job()));
    }

    [Fact]
    public void An_empty_Job_has_every_required_error_at_once()
    {
        Assert.Equal(
            [
                new JobError(JobErrorCodes.CustomerRequired, "customerId"),
                new JobError(JobErrorCodes.DescriptionRequired, "description"),
                new JobError(JobErrorCodes.VisitsRequired, "visits"),
            ],
            JobValidator.Validate(new JobInput(null, null, null, null)));
    }

    [Fact]
    public void No_Customer_or_an_empty_id_is_customer_required()
    {
        Assert.Equal(
            [new JobError(JobErrorCodes.CustomerRequired, "customerId")],
            JobValidator.Validate(Job() with { CustomerId = null }));
        Assert.Equal(
            [new JobError(JobErrorCodes.CustomerRequired, "customerId")],
            JobValidator.Validate(Job() with { CustomerId = Guid.Empty }));
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public void No_description_is_description_required(string? description)
    {
        Assert.Equal(
            [new JobError(JobErrorCodes.DescriptionRequired, "description")],
            JobValidator.Validate(Job() with { Description = description }));
    }

    [Fact]
    public void A_description_of_100_characters_is_valid_and_101_is_description_too_long()
    {
        Assert.Empty(JobValidator.Validate(Job() with { Description = new string('d', 100) }));
        Assert.Equal(
            [new JobError(JobErrorCodes.DescriptionTooLong, "description")],
            JobValidator.Validate(Job() with { Description = new string('d', 101) }));
    }

    [Fact]
    public void Spaces_around_the_description_are_trimmed_before_the_length_is_counted()
    {
        Assert.Empty(JobValidator.Validate(Job() with { Description = "  " + new string('d', 100) + "  " }));
    }

    [Theory]
    [InlineData("Fix\nsink")]
    [InlineData("Fix\r\nsink")]
    [InlineData("Fix" + LineSeparator + "sink")]
    [InlineData("Fix\rsink")]
    [InlineData("Fix" + NextLine + "sink")]
    [InlineData("Fix" + ParagraphSeparator + "sink")]
    public void A_line_break_in_the_description_is_description_invalid(string description)
    {
        Assert.Equal(
            [new JobError(JobErrorCodes.DescriptionInvalid, "description")],
            JobValidator.Validate(Job() with { Description = description }));
    }

    [Fact]
    public void A_description_is_put_in_Unicode_form_C_before_the_length_is_counted()
    {
        // 100 letters typed as e plus the accent: 200 UTF-16 units, 100 once composed.
        Assert.Empty(JobValidator.Validate(Job() with { Description = string.Concat(Enumerable.Repeat("e" + CombiningAcute, 100)) }));
    }

    [Theory]
    [InlineData("\nFix kitchen sink")]
    [InlineData("Fix kitchen sink\r\n")]
    [InlineData(LineSeparator + "Fix kitchen sink" + ParagraphSeparator)]
    public void A_line_break_at_either_end_of_the_description_is_trimmed_and_valid(string description)
    {
        Assert.Empty(JobValidator.Validate(Job() with { Description = description }));
    }

    [Fact]
    public void A_description_over_100_characters_with_a_line_break_is_only_description_invalid()
    {
        Assert.Equal(
            [new JobError(JobErrorCodes.DescriptionInvalid, "description")],
            JobValidator.Validate(Job() with { Description = new string('d', 60) + "\n" + new string('d', 60) }));
    }

    [Theory]
    [InlineData("Replace #2 valve")]
    [InlineData("3/4\" pipe repair")]
    [InlineData("Café counter")]
    [InlineData("Tile & grout @ 50% off")]
    public void Any_other_characters_in_the_description_are_valid(string description)
    {
        Assert.Empty(JobValidator.Validate(Job() with { Description = description }));
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public void No_address_is_valid(string? address)
    {
        Assert.Empty(JobValidator.Validate(Job() with { Address = address }));
    }

    [Fact]
    public void An_address_of_250_characters_is_valid_and_251_is_address_too_long()
    {
        Assert.Empty(JobValidator.Validate(Job() with { Address = new string('a', 250) }));
        Assert.Equal(
            [new JobError(JobErrorCodes.AddressTooLong, "address")],
            JobValidator.Validate(Job() with { Address = new string('a', 251) }));
    }

    [Fact]
    public void The_address_is_cleaned_up_like_a_Customer_Address_before_the_length_is_counted()
    {
        // Every run of spaces becomes one space: 125 words of one letter are 249 characters.
        Assert.Empty(JobValidator.Validate(Job() with { Address = "  " + string.Join("   ", Enumerable.Repeat("a", 125)) + "  " }));
    }

    [Theory]
    [InlineData("12 Main St, Apt #4")]
    [InlineData("O'Brien Rd (rear) & 5/7 Lake-View Dr.")]
    [InlineData("1 Rue Café")]
    public void An_address_the_Customer_address_rule_allows_is_valid(string address)
    {
        Assert.Empty(JobValidator.Validate(Job() with { Address = address }));
    }

    [Theory]
    [InlineData("12 Main St @ the back")]
    [InlineData("12 Main St; Apt 4")]
    [InlineData("12 Main St 50%")]
    public void A_character_the_Customer_address_rule_refuses_is_address_invalid(string address)
    {
        Assert.Equal(
            [new JobError(JobErrorCodes.AddressInvalid, "address")],
            JobValidator.Validate(Job() with { Address = address }));
    }

    [Fact]
    public void An_address_over_250_characters_with_a_refused_character_is_only_address_too_long()
    {
        Assert.Equal(
            [new JobError(JobErrorCodes.AddressTooLong, "address")],
            JobValidator.Validate(Job() with { Address = new string('a', 250) + "@" }));
    }

    [Fact]
    public void No_Visits_is_visits_required()
    {
        Assert.Equal(
            [new JobError(JobErrorCodes.VisitsRequired, "visits")],
            JobValidator.Validate(Job() with { Visits = null }));
        Assert.Equal(
            [new JobError(JobErrorCodes.VisitsRequired, "visits")],
            JobValidator.Validate(Job() with { Visits = [] }));
    }

    [Theory]
    [InlineData(1)]
    [InlineData(5)]
    public void One_to_five_Visits_are_valid(int count)
    {
        Assert.Empty(JobValidator.Validate(Job() with { Visits = Visits(count) }));
    }

    [Fact]
    public void Six_Visits_is_too_many_visits_and_the_Visits_are_not_checked()
    {
        Assert.Equal(
            [new JobError(JobErrorCodes.TooManyVisits, "visits")],
            JobValidator.Validate(Job() with { Visits = Visits(6) }));
        Assert.Equal(
            [new JobError(JobErrorCodes.TooManyVisits, "visits")],
            JobValidator.Validate(Job() with { Visits = [.. Visits(5), new VisitCardInput(null, null, null, null)] }));
    }

    [Fact]
    public void A_Visit_without_a_date_is_date_required()
    {
        Assert.Equal(
            [new JobError(JobErrorCodes.VisitDateRequired, "visits[0].date")],
            JobValidator.Validate(Job() with { Visits = [Visit() with { Date = null }] }));
    }

    [Fact]
    public void A_Visit_without_a_start_time_is_start_time_required()
    {
        Assert.Equal(
            [new JobError(JobErrorCodes.VisitStartTimeRequired, "visits[0].startTime")],
            JobValidator.Validate(Job() with { Visits = [Visit() with { StartTime = null }] }));
    }

    [Fact]
    public void A_Visit_without_an_end_time_is_end_time_required()
    {
        Assert.Equal(
            [new JobError(JobErrorCodes.VisitEndTimeRequired, "visits[0].endTime")],
            JobValidator.Validate(Job() with { Visits = [Visit() with { EndTime = null }] }));
    }

    [Theory]
    [InlineData(9, 0)]
    [InlineData(8, 59)]
    [InlineData(0, 0)]
    public void An_end_time_not_after_the_start_time_is_end_not_after_start(int hour, int minute)
    {
        Assert.Equal(
            [new JobError(JobErrorCodes.VisitEndNotAfterStart, "visits[0].endTime")],
            JobValidator.Validate(Job() with
            {
                Visits = [Visit() with { StartTime = new TimeOnly(9, 0), EndTime = new TimeOnly(hour, minute) }],
            }));
    }

    [Fact]
    public void An_end_time_one_minute_after_the_start_time_is_valid()
    {
        Assert.Empty(JobValidator.Validate(Job() with
        {
            Visits = [Visit() with { StartTime = new TimeOnly(9, 0), EndTime = new TimeOnly(9, 1) }],
        }));
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public void A_Visit_without_a_purpose_is_purpose_required(string? purpose)
    {
        Assert.Equal(
            [new JobError(JobErrorCodes.VisitPurposeRequired, "visits[0].purpose")],
            JobValidator.Validate(Job() with { Visits = [Visit() with { Purpose = purpose }] }));
    }

    [Fact]
    public void A_purpose_of_100_characters_is_valid_and_101_is_purpose_too_long()
    {
        Assert.Empty(JobValidator.Validate(Job() with { Visits = [Visit() with { Purpose = "  " + new string('p', 100) + " " }] }));
        Assert.Equal(
            [new JobError(JobErrorCodes.VisitPurposeTooLong, "visits[0].purpose")],
            JobValidator.Validate(Job() with { Visits = [Visit() with { Purpose = new string('p', 101) }] }));
    }

    [Fact]
    public void A_purpose_is_put_in_Unicode_form_C_before_the_length_is_counted()
    {
        // 100 letters typed as e plus the accent: 200 UTF-16 units, 100 once composed.
        Assert.Empty(JobValidator.Validate(Job() with
        {
            Visits = [Visit() with { Purpose = string.Concat(Enumerable.Repeat("e" + CombiningAcute, 100)) }],
        }));
    }

    [Theory]
    [InlineData("\nInspect the leak")]
    [InlineData("Inspect the leak\r\n")]
    [InlineData(NextLine + "Inspect the leak" + LineSeparator)]
    public void A_line_break_at_either_end_of_the_purpose_is_trimmed_and_valid(string purpose)
    {
        Assert.Empty(JobValidator.Validate(Job() with { Visits = [Visit() with { Purpose = purpose }] }));
    }

    [Theory]
    [InlineData("Inspect\nthe leak")]
    [InlineData("Inspect\r\nthe leak")]
    [InlineData("Inspect" + LineSeparator + "the leak")]
    [InlineData("Inspect\rthe leak")]
    [InlineData("Inspect" + NextLine + "the leak")]
    [InlineData("Inspect" + ParagraphSeparator + "the leak")]
    public void A_line_break_in_the_purpose_is_purpose_invalid(string purpose)
    {
        Assert.Equal(
            [new JobError(JobErrorCodes.VisitPurposeInvalid, "visits[0].purpose")],
            JobValidator.Validate(Job() with { Visits = [Visit() with { Purpose = purpose }] }));
    }

    [Fact]
    public void A_purpose_over_100_characters_with_a_line_break_is_only_purpose_invalid()
    {
        Assert.Equal(
            [new JobError(JobErrorCodes.VisitPurposeInvalid, "visits[0].purpose")],
            JobValidator.Validate(Job() with { Visits = [Visit() with { Purpose = new string('p', 60) + "\n" + new string('p', 60) }] }));
    }

    [Theory]
    [InlineData("Replace #2 valve")]
    [InlineData("Fit 3/4\" pipe")]
    [InlineData("Café counter")]
    public void Any_other_characters_in_the_purpose_are_valid(string purpose)
    {
        Assert.Empty(JobValidator.Validate(Job() with { Visits = [Visit() with { Purpose = purpose }] }));
    }

    [Fact]
    public void A_missing_Visit_entry_has_every_Visit_required_error()
    {
        Assert.Equal(
            [
                new JobError(JobErrorCodes.VisitDateRequired, "visits[1].date"),
                new JobError(JobErrorCodes.VisitStartTimeRequired, "visits[1].startTime"),
                new JobError(JobErrorCodes.VisitEndTimeRequired, "visits[1].endTime"),
                new JobError(JobErrorCodes.VisitPurposeRequired, "visits[1].purpose"),
            ],
            JobValidator.Validate(Job() with { Visits = [Visit(), null] }));
    }

    [Fact]
    public void Every_broken_field_has_its_error_in_the_order_of_the_body()
    {
        Assert.Equal(
            [
                new JobError(JobErrorCodes.AddressInvalid, "address"),
                new JobError(JobErrorCodes.DescriptionTooLong, "description"),
                new JobError(JobErrorCodes.VisitEndNotAfterStart, "visits[0].endTime"),
                new JobError(JobErrorCodes.VisitPurposeTooLong, "visits[0].purpose"),
                new JobError(JobErrorCodes.VisitDateRequired, "visits[2].date"),
                new JobError(JobErrorCodes.VisitPurposeInvalid, "visits[2].purpose"),
            ],
            JobValidator.Validate(new JobInput(
                CustomerId,
                "12 Main St @ the back",
                new string('d', 101),
                [
                    new VisitCardInput(new DateOnly(2026, 11, 25), new TimeOnly(14, 0), new TimeOnly(13, 0), new string('p', 101)),
                    Visit(),
                    new VisitCardInput(null, new TimeOnly(9, 0), new TimeOnly(10, 0), "Inspect\nthe leak"),
                ])));
    }

    private static JobInput Job() => new(CustomerId, "12 Main St, Apt #4", "Fix kitchen sink", [Visit()]);

    private static VisitCardInput Visit() => new(new DateOnly(2026, 11, 25), new TimeOnly(9, 0), new TimeOnly(11, 30), "Inspect the leak");

    private static VisitCardInput?[] Visits(int count) =>
        [.. Enumerable.Range(0, count).Select(day => Visit() with { Date = new DateOnly(2026, 11, 25).AddDays(day) })];
}