using ServiceProvider.Application.Jobs;
using ServiceProvider.Domain.Jobs;

namespace ServiceProvider.Application.Tests.Jobs;

/// <summary>
/// A Job rule an edit or a delete broke, as its error code on <c>id</c> (Story 3.6, Design Note 3.6-T1, decision A2).
/// <see cref="JobRule.CannotBeDeleted"/> is reached by an Active Job whose Estimate is not a Draft (Story 4.1); this test covers its code, and the delete itself is covered end to end in <c>JobsControllerTests.EditDelete</c>.
/// </summary>
public sealed class JobRuleErrorsTests
{
    [Theory]
    [InlineData(JobRule.Locked, "job.locked")]
    [InlineData(JobRule.CompletedLocked, "job.completed_locked")]
    [InlineData(JobRule.CannotBeDeleted, "job.cannot_be_deleted")]
    public void Each_rule_has_its_code_on_id(JobRule rule, string code)
    {
        Assert.Equal(new JobError(code, "id"), JobRuleErrors.From(rule));
    }

    [Fact]
    public void An_unknown_rule_is_a_bug()
    {
        Assert.Throws<InvalidOperationException>(() => JobRuleErrors.From((JobRule)99));
    }
}