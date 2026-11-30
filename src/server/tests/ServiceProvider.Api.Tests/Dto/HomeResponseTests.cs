using ServiceProvider.Api.Dto;
using ServiceProvider.Application.Home.GetHome;

namespace ServiceProvider.Api.Tests.Dto;

public sealed class HomeResponseTests
{
    [Fact]
    public void A_Visit_ToString_shows_the_Visit_id_only()
    {
        var id = Guid.NewGuid();

        Assert.Equal($"HomeVisitResponse {{ VisitId = {id} }}", HomeVisitResponse.From(Visit(id)).ToString());
    }

    [Fact]
    public void From_maps_every_field()
    {
        var id = Guid.NewGuid();
        var jobId = Guid.NewGuid();
        var response = HomeResponse.From(
            new HomeData(
                new DateOnly(2026, 11, 30),
                "Green Lawn Care",
                true,
                [new HomeVisit(id, jobId, new DateOnly(2026, 11, 29), new TimeOnly(22, 0), new TimeOnly(1, 0), "Inspect the leak", "Zorvan Pellicott", null, "Fix kitchen sink")]));

        Assert.Equal(new DateOnly(2026, 11, 30), response.Today);
        Assert.Equal("Green Lawn Care", response.BusinessName);
        Assert.True(response.HasJobs);
        Assert.Equal(
            new HomeVisitResponse(id, jobId, new DateOnly(2026, 11, 29), new TimeOnly(22, 0), new TimeOnly(1, 0), "Inspect the leak", "Zorvan Pellicott", null, "Fix kitchen sink"),
            Assert.Single(response.Visits));
    }

    [Fact]
    public void The_response_ToString_shows_no_personal_data()
    {
        var response = HomeResponse.From(new HomeData(new DateOnly(2026, 11, 30), "Green Lawn Care", true, [Visit(Guid.NewGuid())]));

        var text = response.ToString();

        Assert.Contains("Today = ", text, StringComparison.Ordinal);
        Assert.DoesNotContain("Green Lawn", text, StringComparison.Ordinal);
        Assert.DoesNotContain("Zorvan", text, StringComparison.Ordinal);
        Assert.DoesNotContain("Main St", text, StringComparison.Ordinal);
        Assert.DoesNotContain("leak", text, StringComparison.Ordinal);
    }

    private static HomeVisit Visit(Guid id) =>
        new(id, Guid.NewGuid(), new DateOnly(2026, 11, 30), new TimeOnly(8, 0), new TimeOnly(9, 0), "Inspect the leak", "Zorvan Pellicott", "12 Main St", "Fix kitchen sink");
}