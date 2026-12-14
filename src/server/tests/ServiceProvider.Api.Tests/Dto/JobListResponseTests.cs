using ServiceProvider.Api.Dto;
using ServiceProvider.Application.Jobs.ListJobs;
using ServiceProvider.Domain.Jobs;

namespace ServiceProvider.Api.Tests.Dto;

public sealed class JobListResponseTests
{
    private static readonly JobListVisit NextVisit = new(new DateOnly(2026, 11, 30), new TimeOnly(8, 0), new TimeOnly(9, 0), "Inspect the leak");

    [Fact]
    public void A_row_ToString_shows_the_id_only()
    {
        var id = Guid.NewGuid();
        var row = JobListItemResponse.From(Item(id));

        Assert.Equal($"JobListItemResponse {{ Id = {id} }}", row.ToString());
    }

    [Fact]
    public void From_maps_every_row_field()
    {
        var id = Guid.NewGuid();
        var lastVisit = new JobListVisit(new DateOnly(2026, 11, 20), new TimeOnly(22, 0), new TimeOnly(1, 0), "Emergency call");
        var row = JobListItemResponse.From(
            new JobListItem(id, "Fix kitchen sink", JobStatus.Canceled, "12 Main St", "Zorvan Pellicott", ["5552345678", "5553456789"], null, lastVisit, null, new DateOnly(2026, 11, 27), true, false));

        Assert.Equal(id, row.Id);
        Assert.Equal("Fix kitchen sink", row.Description);
        Assert.Equal(JobStatus.Canceled, row.Status);
        Assert.Equal("12 Main St", row.Address);
        Assert.Equal("Zorvan Pellicott", row.CustomerName);
        Assert.Equal(["5552345678", "5553456789"], row.CustomerPhones);
        Assert.Null(row.NextVisit);
        Assert.Equal(new JobListVisitResponse(lastVisit.Date, lastVisit.StartTime, lastVisit.EndTime, lastVisit.Purpose), row.LastVisit);
        Assert.Null(row.PaidOn);
        Assert.Equal(new DateOnly(2026, 11, 27), row.CanceledOn);
        Assert.True(row.HasEstimate);
        Assert.False(row.HasInvoice);
    }

    [Fact]
    public void From_maps_HasEstimate_and_HasInvoice_each_to_its_own_field()
    {
        var invoiced = JobListItemResponse.From(
            new JobListItem(Guid.NewGuid(), "Fix kitchen sink", JobStatus.Active, null, "Zorvan Pellicott", [], null, null, null, null, false, true));

        Assert.False(invoiced.HasEstimate);
        Assert.True(invoiced.HasInvoice);
    }

    [Fact]
    public void The_list_ToString_shows_today_and_no_personal_data()
    {
        var id = Guid.NewGuid();
        var list = JobListResponse.From(new JobList(new DateOnly(2026, 11, 29), [Item(id)]));

        var text = list.ToString();

        Assert.Contains("Today = ", text, StringComparison.Ordinal);
        Assert.Equal(id, Assert.Single(list.Items).Id);
        Assert.DoesNotContain("Zorvan", text, StringComparison.Ordinal);
        Assert.DoesNotContain("5552345678", text, StringComparison.Ordinal);
        Assert.DoesNotContain("Main St", text, StringComparison.Ordinal);
        Assert.DoesNotContain("kitchen", text, StringComparison.Ordinal);
        Assert.DoesNotContain("leak", text, StringComparison.Ordinal);
    }

    [Fact]
    public void A_Visit_ToString_shows_no_purpose()
    {
        var visit = JobListVisitResponse.FromOrNull(NextVisit)!;

        Assert.DoesNotContain("leak", visit.ToString(), StringComparison.Ordinal);
    }

    private static JobListItem Item(Guid id) =>
        new(id, "Fix kitchen sink", JobStatus.Active, "12 Main St", "Zorvan Pellicott", ["5552345678"], NextVisit, null, null, null, false, true);
}